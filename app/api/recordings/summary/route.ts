
import { NextRequest, NextResponse } from "next/server";
import { generateSummary } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    // 1. Parse the request body to extract the video URL
    const body = await req.json();
    const videoUrl = body?.link || body?.videoUrl;

    console.log("Received videoUrl:", videoUrl);

    if (!videoUrl) {
      return NextResponse.json({ error: "videoUrl parameter is required" }, { status: 400 });
    }

    // 2. Retrieve API keys from environment variables
    const SUPADATA_API_KEY = process.env.SUPADATA_API_KEY;
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    console.log("SUPADATA_API_KEY exists:", !!SUPADATA_API_KEY);
    console.log("GEMINI_API_KEY exists:", !!GEMINI_API_KEY);
    console.log("GEMINI_API_KEY length:", GEMINI_API_KEY?.length ?? 0);

    // 3. Ensure the Supadata API key is configured
    if (!SUPADATA_API_KEY) {
      return NextResponse.json({ error: "Supadata API key is not configured" }, { status: 500 });
    }

    try {
      console.log("Calling Supadata API...");

      // 4. Initiate the transcription process by calling the Supadata API
      // Call Supadata transcript API with the videoUrl
      const apiResponse = await fetch(
        `https://api.supadata.ai/v1/transcript?url=${encodeURIComponent(videoUrl)}&text=true&mode=auto&lang=en&spk_labels=true`,
        {
          method: "GET",
          headers: {
            "x-api-key": SUPADATA_API_KEY,
          },
        }
      );

      console.log("Supadata API response status:", apiResponse.status);

      if (!apiResponse.ok) {
        const errorText = await apiResponse.text();
        console.error("Supadata API error:", errorText);
        return NextResponse.json({ error: `Supadata API error: ${errorText}` }, { status: apiResponse.status });
      }

      let transcriptData = await apiResponse.json();
      console.log("Supadata transcript API response keys:", Object.keys(transcriptData));

      // 5. Handle asynchronous processing (202 Accepted) by polling for the result
      // Handle 202 Accepted (Processing)
      if (apiResponse.status === 202 && transcriptData.jobId) {
        console.log("Supadata returned 202, polling for transcript... JobID:", transcriptData.jobId);
        const jobId = transcriptData.jobId;
        let attempts = 0;
        const maxAttempts = 10; // 10 attempts -> ~20 seconds

        while (attempts < maxAttempts) {
          attempts++;
          await new Promise((resolve) => setTimeout(resolve, 2000)); // Wait 2s

          console.log(`Polling attempt ${attempts}/${maxAttempts}...`);
          const pollResponse = await fetch(`https://api.supadata.ai/v1/transcript/${jobId}`, {
            headers: { "x-api-key": SUPADATA_API_KEY },
          });

          if (pollResponse.ok) {
            const pollData = await pollResponse.json();
            if (
              pollData.status === "completed" ||
              pollData.text ||
              pollData.transcript ||
              pollData.content
            ) {
              transcriptData = pollData;
              console.log("Transcript retrieved successfully via polling");
              break;
            } else if (pollData.status === "failed") {
              throw new Error("Supadata transcription job failed");
            }
            // If still processing, continue loop
          } else {
            const errText = await pollResponse.text();
            console.error("Polling error:", errText);
          }
        }
      }

      // 6. Format the transcript data, handling segments and speakers if available
      let transcript = "";
      if (transcriptData) {
        if (transcriptData.segments && Array.isArray(transcriptData.segments)) {
          transcript = transcriptData.segments
            .map((segment: any) => {
              const speaker = segment.speaker ? `Speaker ${segment.speaker}` : "Speaker";
              return `${speaker}: ${segment.text}`;
            })
            .join("\n\n");
        } else {
          transcript = transcriptData.content || transcriptData.text || transcriptData.transcript || "";
        }
      }

      console.log("Transcript length:", transcript?.length ?? 0);

      let summary = "";

      // 7. Generate a summary of the transcript using the Gemini API if the key is present
      // If Gemini key is available, generate summary
      if (GEMINI_API_KEY && transcript) {
        summary = await generateSummary(transcript);
      } else if (!GEMINI_API_KEY) {
        console.log("Gemini API key not configured");
        summary = "Transcript generated successfully. Gemini API key not configured for summarization.";
      } else if (!transcript) {
        console.log("No transcript to summarize");
        summary = "No transcript content available for summarization.";
      }

      console.log("Final response - transcript length:", transcript.length, "summary length:", summary.length);

      // 8. Construct and return the final JSON response with transcript, summary, and debug info
      return NextResponse.json({
        transcript,
        summary,
        videoUrl,
        debug: {
          supadata_response_keys: Object.keys(transcriptData || {}),
          transcript_length: transcript.length,
          summary_length: summary.length,
          gemini_configured: !!GEMINI_API_KEY,
        },
      });
    } catch (err: any) {
      console.error("General error:", err);
      return NextResponse.json({ error: err?.message ?? "Unknown error" }, { status: 500 });
    }
  } catch (parseError) {
    console.error("JSON parse error:", parseError);
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

// 9. GET handler for backward compatibility, redirecting to the POST handler
// Keep GET method for backward compatibility
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const videoUrl = url.searchParams.get("videoUrl");

  if (!videoUrl) {
    return NextResponse.json({ error: "videoUrl parameter is required" }, { status: 400 });
  }

  // Redirect to POST method by calling it internally
  const mockReq = {
    json: () => Promise.resolve({ link: videoUrl }),
  } as unknown as NextRequest;

  return POST(mockReq);
}
