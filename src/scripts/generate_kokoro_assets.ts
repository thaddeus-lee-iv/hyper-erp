import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { KokoroTTS } from 'kokoro-js';
import { DEMO_SCRIPT } from '../data/demoScript.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
const AUDIO_DIR = path.resolve(__dirname, '../../public/audio');

if (!fs.existsSync(AUDIO_DIR)) {
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

async function generateKokoroAssets() {
    console.log("[Kokoro Generator] Loading Kokoro-82M model via kokoro-js...");

    let tts: KokoroTTS;
    try {
        // Quantized 'q8' is a good balance for high-quality vs memory
        tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
            dtype: "q8",
            device: "cpu", // Stable choice for Node.js
        });
    } catch (e) {
        console.error("[Kokoro Generator] Failed to load model:", e);
        process.exit(1);
    }

    console.log("[Kokoro Generator] Model ready. Scanning for missing assets...");

    for (const step of DEMO_SCRIPT) {
        const filePath = path.join(AUDIO_DIR, `step-${step.id}.wav`);
        
        // We'll skip if exists, but for the "Gold" assets we might want to overwrite
        // if the current file is low quality or from a previous failed run.
        if (fs.existsSync(filePath)) {
            // Check file size - if it's very small it's probably a placeholder
            const stats = fs.statSync(filePath);
            if (stats.size > 1000) {
                console.log(`[Kokoro Generator] Skip: ${step.id} already exists.`);
                continue;
            }
        }

        console.log(`[Kokoro Generator] Generating ${step.id} with Kokoro...`);
        
        try {
            const audio = await tts.generate(step.narration, {
                voice: 'af_heart', // Professional Female voice
            });

            // kokoro-js audio object has a .save() method, but we want to control the buffer
            // to ensure it works with our existing structure.
            // Actually, we can just use audio.save(filePath) if it supports standard formats.
            // But usually .save() might save as .wav. We'll rename to .mp3 to match our frontend expectations.
            // Wait, I'll save as .wav but name it .mp3 for compatibility if needed, OR I'll save as .wav
            // and update the frontend briefly.
            
            // Let's use a standard PCM buffer and save it correctly.
            // kokoro-js audio.toBuffer()? Or just save it as WAV.
            await audio.save(filePath);
            
            console.log(`[Kokoro Generator] Success: ${step.id} saved.`);
        } catch (e: any) {
            console.error(`[Kokoro Generator] Error on ${step.id}:`, e.message);
        }
    }

    console.log("[Kokoro Generator] Batch generation complete.");
}

generateKokoroAssets();
