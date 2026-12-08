import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEMO_SCRIPT } from '../data/demoScript.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const AUDIO_DIR = path.resolve(__dirname, '../../public/audio');

if (!fs.existsSync(AUDIO_DIR)) {
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

async function generateGoldAudio() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("GEMINI_API_KEY is missing from .env");
        process.exit(1);
    }

    console.log(`[Gold Asset Generator] Starting generation for ${DEMO_SCRIPT.length} steps...`);

    for (const step of DEMO_SCRIPT) {
        const filePath = path.join(AUDIO_DIR, `step-${step.id}.mp3`);
        
        if (fs.existsSync(filePath)) {
            console.log(`[Gold Asset Generator] Skip: ${step.id} already exists.`);
            continue;
        }

        console.log(`[Gold Asset Generator] Generating: ${step.id}...`);

        try {
            let attempt = 0;
            let audioBase64 = null;
            const maxAttempts = 5;

            while (attempt < maxAttempts && !audioBase64) {
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-tts-preview:generateContent?key=${apiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: step.narration }] }],
                        generationConfig: { 
                            responseModalities: ["AUDIO"],
                            speechConfig: {
                                voiceConfig: {
                                    prebuiltVoiceConfig: {
                                        voiceName: "Aoede" 
                                    }
                                }
                            }
                        }
                    })
                });

                if (!response.ok) {
                    const err = await response.json();
                    if (response.status === 429) {
                        console.warn(`[Gold Asset Generator] Quota hit for ${step.id}. Retrying in 60s (Attempt ${attempt + 1}/${maxAttempts})...`);
                        await new Promise(r => setTimeout(r, 60000));
                        attempt++;
                        continue;
                    }
                    console.warn(`[Gold Asset Generator] Failed for ${step.id}: ${response.status}`, err);
                    break;
                }

                const data: any = await response.json();
                audioBase64 = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
                
                if (audioBase64) {
                    fs.writeFileSync(filePath, Buffer.from(audioBase64, 'base64'));
                    console.log(`[Gold Asset Generator] Success: ${step.id} saved to static assets.`);
                } else {
                    console.warn(`[Gold Asset Generator] No audio data for ${step.id}`);
                    break;
                }
            }
        } catch (e: any) {
            console.error(`[Gold Asset Generator] Exception for ${step.id}:`, e.message);
        }

        // Delay between steps to stay under quota
        await new Promise(r => setTimeout(r, 10000));
    }

    console.log("[Gold Asset Generator] Finished.");
}

generateGoldAudio();
