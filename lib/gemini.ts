
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Helper: robustly extract text from Gemini candidate
function extractTextFromCandidate(candidate: any): string {
    if (!candidate) return "";
    // Common path: candidate.content.parts[].text
    if (candidate.content?.parts && Array.isArray(candidate.content.parts)) {
        return candidate.content.parts.map((p: any) => p.text || "").filter(Boolean).join("\n\n");
    }
    // Alternate path: candidate.output[].content.parts (streaming-like variants)
    if (candidate.output && Array.isArray(candidate.output)) {
        const outParts: string[] = [];
        for (const o of candidate.output) {
            if (o.content?.parts) {
                for (const p of o.content.parts) {
                    if (p.text) outParts.push(p.text);
                }
            }
            // some outputs have text directly
            if (o.text) outParts.push(o.text);
        }
        if (outParts.length) return outParts.join("\n\n");
    }
    // Some variants: candidate.text or candidate.content.text
    if (candidate.text) return candidate.text;
    if (candidate.content?.text) return candidate.content.text;
    // Last resort: JSON stringify (limited length)
    try {
        return JSON.stringify(candidate).slice(0, 20000);
    } catch {
        return "";
    }
}

export async function generateSummary(transcript: string): Promise<string> {
    if (!GEMINI_API_KEY) {
        console.log("Gemini API key not configured");
        return "Transcript generated successfully. Gemini API key not configured for summarization.";
    }

    if (!transcript) {
        console.log("No transcript to summarize");
        return "No transcript content available for summarization.";
    }

    try {
        console.log("Calling Gemini API for summarization...");

        // Trim transcript for safety but keep a large chunk if needed
        const safeTranscriptChunk = String(transcript).substring(0, 24000);

        const prompt = `You are a concise assistant. Provide a short summary (3-6 bullet points) and a one-sentence TL;DR of the following meeting transcript. If speaker names are available (e.g., Speaker 1, Speaker 2), please use them in the summary to attribute key points. If the transcript is unintelligible or contains no meaningful content, please state that clearly instead of generating a hallucinated summary.\n\n${safeTranscriptChunk}`;

        // Use response_mime_type to encourage plain text; robust generationConfig
        const requestBody: any = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 2048,
                response_mime_type: "text/plain",
            },
        };

        console.log("Gemini request body:", JSON.stringify(requestBody, null, 2));

        const geminiResp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(requestBody),
            }
        );

        console.log("Gemini API response status:", geminiResp.status);

        // Read raw response text for robust debug/parsing
        const geminiRawText = await geminiResp.text();
        let geminiJson: any;
        try {
            geminiJson = JSON.parse(geminiRawText);
        } catch (e) {
            console.error("Failed to parse Gemini JSON. Raw response:", geminiRawText);
            throw new Error("Gemini returned non-JSON response");
        }

        console.log("Gemini top-level keys:", Object.keys(geminiJson || {}));
        console.log(
            "Gemini full (candidate 0) debug:",
            JSON.stringify(geminiJson?.candidates?.[0] ?? geminiJson, null, 2)
        );

        if (!geminiJson) {
            return "Gemini returned an empty or unparsable response.";
        } else if (!geminiJson.candidates || geminiJson.candidates.length === 0) {
            // Provide debug info when no candidates
            const promptFeedback = geminiJson.promptFeedback || geminiJson.usageMetadata || geminiJson?.contentFilterResults;
            console.warn("No candidates from Gemini. promptFeedback/usage/contentFilter:", JSON.stringify(promptFeedback ?? {}, null, 2));
            return "Gemini returned no candidates. The request may have been blocked by safety filters. See debug.promptFeedback for details.";
        } else {
            // Extract text from each candidate defensively and choose the longest
            const candidateTexts = geminiJson.candidates.map((c: any) => extractTextFromCandidate(c)).filter(Boolean);
            console.log("Candidate texts lengths:", candidateTexts.map((t: string) => t.length));
            const summary = (candidateTexts.sort((a: string, b: string) => b.length - a.length)[0] || "").trim();

            if (!summary) {
                const info = {
                    candidates: geminiJson.candidates.map((c: any) => ({
                        finishReason: c.finishReason,
                        safetyRatings: c.safetyRatings?.map((s: any) => ({ category: s.category, probability: s.probability })) ?? null,
                        hasContentParts: !!(c.content?.parts),
                    })),
                };
                console.warn("Candidates had no extractable text. info:", JSON.stringify(info, null, 2));
                return "Gemini returned candidates but no extractable text. Check debug logs for finishReason / safetyRatings.";
            }
            return summary;
        }
    } catch (summaryError: any) {
        console.error("Summary generation failed:", summaryError);
        return `Summary generation failed: ${summaryError?.message ?? String(summaryError)}`;
    }
}
