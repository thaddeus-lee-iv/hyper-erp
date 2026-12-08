using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using System.Security.Cryptography;
using System.Text;

namespace BinaryHdcService
{
    public class BinaryHdcEngine
    {
        public const int Dimensions = 8192;
        public const int UlongCount = Dimensions / 64; // 128 elements

        private readonly TokenNormalizer _normalizer;
        private readonly ConcurrentDictionary<string, ulong[]> _vocab = new();
        private readonly ConcurrentDictionary<string, ulong[]> _cache = new();
        private readonly ulong[] _tieBreaker;

        public int NgramWeight { get; set; } = 1;
        public int SubwordWeight { get; set; } = 1;
        public bool HybridEnabled => _normalizer.HasTiktoken;

        public BinaryHdcEngine(TokenNormalizer normalizer, int ngramWeight = 1, int subwordWeight = 1)
        {
            _normalizer = normalizer;
            NgramWeight = ngramWeight > 0 ? ngramWeight : 1;
            SubwordWeight = subwordWeight > 0 ? subwordWeight : 1;
            _tieBreaker = GetTokenVector("_HDC_TIE_BREAKER_SYS_");
        }

        private ulong[] GetTokenVector(string token)
        {
            return _vocab.GetOrAdd(token, t =>
            {
                using var sha = SHA256.Create();
                var hash = sha.ComputeHash(Encoding.UTF8.GetBytes(t));
                var rng = new Random(BitConverter.ToInt32(hash, 0));
                var vec = new ulong[UlongCount];
                var buffer = new byte[8];
                for (int i = 0; i < UlongCount; i++)
                {
                    rng.NextBytes(buffer);
                    vec[i] = BitConverter.ToUInt64(buffer, 0);
                }
                return vec;
            });
        }

        public ulong[] EncodeText(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return new ulong[UlongCount];

            return _cache.GetOrAdd(text, t =>
            {
                var ngrams = _normalizer.GetNGrams(t);
                if (!HybridEnabled)
                {
                    return ngrams.Count > 0
                        ? Bundle(ngrams.Select(GetTokenVector).ToList())
                        : new ulong[UlongCount];
                }

                var subwords = _normalizer.GetSubwordTokens(t);
                var pooledVectors = new List<ulong[]>(ngrams.Count + subwords.Count);
                var pooledWeights = new List<int>(ngrams.Count + subwords.Count);

                foreach (var ng in ngrams)
                {
                    pooledVectors.Add(GetTokenVector(ng));
                    pooledWeights.Add(NgramWeight);
                }

                foreach (var sw in subwords)
                {
                    pooledVectors.Add(GetTokenVector(sw));
                    pooledWeights.Add(SubwordWeight);
                }

                return pooledVectors.Count > 0
                    ? Bundle(pooledVectors, pooledWeights)
                    : new ulong[UlongCount];
            });
        }

        // Exposing Bundle for Holographic Row Construction (With optional weight prioritizing)
        public ulong[] Bundle(IReadOnlyList<ulong[]> vectors, IReadOnlyList<int>? weights = null)
        {
            if (vectors == null || vectors.Count == 0) return new ulong[UlongCount];
            if (vectors.Count == 1)
            {
                var copy = new ulong[UlongCount];
                Array.Copy(vectors[0], copy, UlongCount);
                return copy;
            }

            var result = new ulong[UlongCount];
            int totalWeight = weights?.Sum() ?? vectors.Count;
            if (totalWeight <= 0) return result;

            for (int block = 0; block < UlongCount; block++)
            {
                ulong blockResult = 0;
                ulong tieBlock = _tieBreaker[block];
                for (int bit = 0; bit < 64; bit++)
                {
                    ulong mask = 1UL << bit;
                    int sum = 0;
                    for (int v = 0; v < vectors.Count; v++) 
                    {
                        if ((vectors[v][block] & mask) != 0) 
                        {
                            sum += weights != null ? weights[v] : 1;
                        }
                    }

                    int doubleSum = sum * 2;
                    if (doubleSum > totalWeight)
                    {
                        blockResult |= mask;
                    }
                    else if (doubleSum == totalWeight && (tieBlock & mask) != 0)
                    {
                        blockResult |= mask;
                    }
                }
                result[block] = blockResult;
            }
            return result;
        }

        public ulong[] Bind(ulong[] a, ulong[] b)
        {
            var result = new ulong[UlongCount];
            for (int i = 0; i < UlongCount; i++) result[i] = a[i] ^ b[i];
            return result;
        }
        
        // Unbind is mathematically identical to Bind in XOR operations
        public ulong[] Unbind(ulong[] bound, ulong[] key) => Bind(bound, key);

        public double Similarity(ulong[] a, ulong[] b)
        {
            int distance = 0;
            for (int i = 0; i < UlongCount; i++)
            {
                distance += BitOperations.PopCount(a[i] ^ b[i]);
            }
            return 1.0 - ((double)distance / Dimensions);
        }

        // Cyclic Bit Shift (Permutation) for Sequences
        public ulong[] Permute(ulong[] vector, int shifts)
        {
            var result = new ulong[UlongCount];
            int blockShift = shifts / 64;
            int bitShift = shifts % 64;

            for (int i = 0; i < UlongCount; i++)
            {
                int srcIdx = (i - blockShift) % UlongCount;
                if (srcIdx < 0) srcIdx += UlongCount;
                
                int prevIdx = (srcIdx - 1) % UlongCount;
                if (prevIdx < 0) prevIdx += UlongCount;

                if (bitShift == 0)
                {
                    result[i] = vector[srcIdx];
                }
                else
                {
                    ulong current = vector[srcIdx] << bitShift;
                    ulong carry = vector[prevIdx] >> (64 - bitShift);
                    result[i] = current | carry;
                }
            }
            return result;
        }

        // Thermometer Code (Scalar Representation)
        public ulong[] EncodeScalar(double value, double min, double max)
        {
            double percentage = Math.Max(0.0, Math.Min(1.0, (value - min) / (max - min)));
            var vecZero = GetTokenVector("_SCALAR_MIN_SYS_");
            var vecMax = GetTokenVector("_SCALAR_MAX_SYS_");
            
            ulong[] result = new ulong[UlongCount];
            for (int i = 0; i < UlongCount; i++)
            {
                ulong blockZero = vecZero[i];
                ulong blockMax = vecMax[i];
                ulong finalBlock = 0;

                for (int bit=0; bit<64; bit++)
                {
                    int bitIndex = i * 64 + bit;
                    // Deterministic scatter for smooth interpolation
                    double bitThreshold = (BitConverter.ToUInt32(SHA256.HashData(BitConverter.GetBytes(bitIndex)), 0) % 100000) / 100000.0;
                    
                    ulong bitMask = 1UL << bit;
                    if (percentage > bitThreshold) finalBlock |= (blockMax & bitMask);
                    else finalBlock |= (blockZero & bitMask);
                }
                result[i] = finalBlock;
            }
            return result;
        }

        public byte[] ToByteArray(ulong[] vector)
        {
            var bytes = new byte[Dimensions / 8];
            Buffer.BlockCopy(vector, 0, bytes, 0, bytes.Length);
            return bytes;
        }
        
        public ulong[] FromByteArray(byte[] bytes)
        {
            var vector = new ulong[UlongCount];
            Buffer.BlockCopy(bytes, 0, vector, 0, bytes.Length);
            return vector;
        }
    }
}
