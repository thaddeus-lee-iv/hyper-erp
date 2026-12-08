using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Microsoft.ML.Tokenizers;

namespace BinaryHdcService
{
    public class TokenNormalizer
    {
        private readonly int _ngramSize;
        private readonly Dictionary<string, string> _synonyms;
        private readonly HashSet<string> _commonWords;
        private readonly Tokenizer? _tiktoken;

        private static readonly Regex CamelCaseLowerUpper = new Regex(@"([a-z0-9])([A-Z])", RegexOptions.Compiled);
        private static readonly Regex CamelCaseUpperTitle = new Regex(@"([A-Z]+)([A-Z][a-z])", RegexOptions.Compiled);
        private static readonly Regex LongDigitSequence = new Regex(@"\d{4,}", RegexOptions.Compiled);
        private static readonly Regex WordSplitter = new Regex(@"[^a-z0-9]+", RegexOptions.Compiled);

        private static readonly HashSet<string> DefaultStopWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "the", "and", "for", "with", "from", "that", "this", "are", "was", "were",
            "has", "have", "had", "not", "but", "all", "any", "can", "will", "into",
            "true", "false", "null", "none", "n/a", "na", "root", "core", "open", "end",
            "field", "fields", "folder", "card", "value", "values", "history", "skills"
        };

        public TokenNormalizer(int ngramSize = 3, Dictionary<string, string>? synonyms = null, HashSet<string>? commonWords = null, Tokenizer? tiktoken = null)
        {
            _ngramSize = ngramSize;
            _tiktoken = tiktoken;
            
            _synonyms = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (synonyms != null)
            {
                foreach (var kvp in synonyms)
                {
                    _synonyms[kvp.Key] = kvp.Value.ToLowerInvariant();
                }
            }

            _commonWords = new HashSet<string>(DefaultStopWords, StringComparer.OrdinalIgnoreCase);
            if (commonWords != null)
            {
                foreach (var word in commonWords)
                {
                    _commonWords.Add(word);
                }
            }
        }

        public string SplitCamelCase(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return text;
            var s1 = CamelCaseLowerUpper.Replace(text, "$1 $2");
            return CamelCaseUpperTitle.Replace(s1, "$1 $2");
        }

        public string ExpandSynonyms(string text)
        {
            if (string.IsNullOrWhiteSpace(text) || _synonyms.Count == 0) return text;
            
            var tokens = text.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < tokens.Length; i++)
            {
                var token = tokens[i];
                if (_commonWords.Contains(token)) continue;

                if (_synonyms.TryGetValue(token, out string? replacement))
                {
                    tokens[i] = replacement;
                }
            }
            return string.Join(" ", tokens);
        }

        public string Normalize(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return "";
            
            // 1. Split Camel Case
            var splitText = SplitCamelCase(text);
            
            // 2. Expand synonyms
            var expanded = ExpandSynonyms(splitText);

            // 3. Lowercase & collapse only 4+ digit numbers (preserve Tier 1/2/3, B1/B2, etc.)
            var normalized = expanded.ToLowerInvariant();
            normalized = LongDigitSequence.Replace(normalized, "0000");
            
            return normalized.Trim();
        }

        public List<string> ExtractCleanWords(string normalizedText, int maxRepeatPerWord = 2)
        {
            if (string.IsNullOrWhiteSpace(normalizedText)) return new List<string>();

            var rawTokens = WordSplitter.Split(normalizedText)
                .Where(w => w.Length >= 2 && w != "0000")
                .ToList();

            var filtered = rawTokens.Where(w => !_commonWords.Contains(w)).ToList();
            // Fallback to raw tokens if every word in a short input was a stopword (e.g., "true" or "open")
            var source = filtered.Count > 0 ? filtered : rawTokens;

            var counts = new Dictionary<string, int>(StringComparer.Ordinal);
            var result = new List<string>(source.Count);
            foreach (var word in source)
            {
                counts.TryGetValue(word, out int c);
                if (c < maxRepeatPerWord)
                {
                    counts[word] = c + 1;
                    result.Add(word);
                }
            }
            return result;
        }

        public List<string> GetNGrams(string text)
        {
            var normalized = Normalize(text);
            if (string.IsNullOrEmpty(normalized)) return new List<string>();

            var words = ExtractCleanWords(normalized);
            if (words.Count == 0)
            {
                if (normalized.Length < _ngramSize) return new List<string> { normalized };
                var fallback = new List<string>();
                for (int i = 0; i <= normalized.Length - _ngramSize; i++)
                {
                    fallback.Add(normalized.Substring(i, _ngramSize));
                }
                return fallback;
            }

            var ngrams = new List<string>();
            foreach (var word in words)
            {
                if (word.Length < _ngramSize)
                {
                    ngrams.Add(word);
                    continue;
                }
                for (int i = 0; i <= word.Length - _ngramSize; i++)
                {
                    ngrams.Add(word.Substring(i, _ngramSize));
                }
            }
            return ngrams;
        }

        public bool HasTiktoken => _tiktoken != null;

        public List<string> GetSubwordTokens(string text)
        {
            var normalized = Normalize(text);
            if (string.IsNullOrWhiteSpace(normalized)) return new List<string>();

            if (_tiktoken == null)
            {
                return GetNGrams(normalized);
            }

            var words = ExtractCleanWords(normalized);
            if (words.Count == 0)
            {
                var rawIds = _tiktoken.EncodeToIds(normalized);
                return rawIds.Select(id => $"_TK_{id}").ToList();
            }

            var tokens = new List<string>(words.Count * 2);
            foreach (var word in words)
            {
                if (word.Length >= 4)
                {
                    tokens.Add($"_STEM_{word.Substring(0, 4)}");
                }
                else
                {
                    tokens.Add($"_W_{word}");
                }
                // Prefix with a space so BPE tokenization is position-invariant
                var ids = _tiktoken.EncodeToIds(" " + word);
                foreach (var id in ids)
                {
                    tokens.Add($"_TK_{id}");
                }
            }

            return tokens;
        }
    }
}
