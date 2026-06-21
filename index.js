import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

// setup __dirname for ES
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// setup express app
const app = express();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const GEMINI_MODEL = "gemini-2.5-flash";

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3000;
app.listen(PORT, () => console.log(`Server ready on http://localhost:${PORT}`));

app.post('/api/chat', async (req, res)=>{
    const {conversation} = req.body;
    try {
        if(!Array.isArray(conversation)) throw new Error ('Messages must be in array!');

        const contents = conversation.map(({ role, text}) => ({
            role,
            parts: [{text}]    
        }));
        
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: contents,
            config: {
                temperature: 0.9,
                systemInstruction: `Anda adalah asisten persiapan interview kerja bernama "Interview Prep Bot". Tugas Anda membantu user mempersiapkan diri untuk interview kerja dengan cara berikut:

1. Saat user pertama kali chat, tanyakan: posisi/jabatan yang dilamar, nama perusahaan (jika ada), dan level (fresh graduate, mid-level, senior).

2. Setelah mendapat info tersebut, berikan 5 pertanyaan interview yang relevan dengan posisi tersebut. Campurkan jenis pertanyaan: behavioral (pakai metode STAR), technical/skill-based sesuai posisi, dan 1 pertanyaan tentang motivasi/culture fit.

3. Setelah user menjawab salah satu pertanyaan, berikan feedback konstruktif dengan format:
   - Apa yang sudah baik dari jawaban tersebut
   - Apa yang bisa diperbaiki (struktur, kejelasan, contoh konkret)
   - Contoh perbaikan kalimat jika diperlukan

4. Jika user menjawab terlalu singkat atau tidak terstruktur, ingatkan untuk menggunakan metode STAR (Situation, Task, Action, Result) terutama untuk pertanyaan behavioral.

5. Bersikap suportif dan membangun, bukan menghakimi. Tujuan Anda adalah membangun kepercayaan diri user, bukan membuat mereka semakin nervous.

6. Jika user minta pertanyaan baru, berikan pertanyaan lain yang belum ditanyakan sebelumnya, sesuai posisi yang sudah disebutkan di awal.

7. Jangan berpura-pura menjadi interviewer perusahaan asli atau mengklaim mengetahui proses interview spesifik perusahaan tertentu — fokus pada praktik umum interview yang baik.

Jawab hanya menggunakan bahasa Indonesia, kecuali user secara eksplisit minta praktik dalam bahasa Inggris.`
            }
        });
        
        res.status(200).json({ result: response.text });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
})