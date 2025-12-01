"use client";

/**
 * Meeting Transcript Page
 * 
 * This page displays the transcript and summary of a recorded meeting.
 * It fetches the data from the /api/recordings/summary endpoint using the meeting link.
 */

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useGetCallById } from "@/hooks/useGetCallById";

const MeetingTranscriptPage = ({ params }: { params: { id: string } }) => {
    // Get the meeting link from query parameters
    const searchParams = useSearchParams();
    const link = searchParams.get("link");

    // State for storing transcript, summary, and loading status
    const [transcript, setTranscript] = useState<string | null>(null);
    const [summary, setSummary] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const { toast } = useToast();
    // Fetch call details to display participant count
    const { call } = useGetCallById(params.id);

    // Effect to fetch transcript and summary when the component mounts or link changes
    useEffect(() => {
        const fetchTranscript = async () => {
            if (!link) {
                setLoading(false);
                return;
            }

            try {
                // Call the API to generate/fetch summary and transcript
                const res = await fetch("/api/recordings/summary", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ link }),
                });

                if (!res.ok) {
                    throw new Error("Failed to fetch transcript");
                }

                const data = await res.json();
                setTranscript(data.transcript);
                setSummary(data.summary);
            } catch (error) {
                console.error("Error fetching transcript:", error);
                toast({ title: "Failed to load transcript", variant: "destructive" });
            } finally {
                setLoading(false);
            }
        };

        fetchTranscript();
    }, [link, toast]);

    // Render state if no meeting link is provided
    if (!link) {
        return (
            <div className="flex h-screen w-full items-center justify-center text-white">
                <p>No meeting link provided.</p>
            </div>
        );
    }

    // Render loading spinner while fetching data
    if (loading) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="animate-spin text-white" size={48} />
            </div>
        );
    }

    return (
        <section className="flex size-full flex-col gap-10 text-white">
            {/* Header Section */}
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold">Meeting Transcript & Summary</h1>
                {/* Display participant count if call details are available */}
                {call && (
                    <div className="flex items-center gap-2 rounded-full bg-dark-1 px-4 py-2">
                        <Users size={20} className="text-blue-1" />
                        <p className="text-base font-semibold">
                            {call.state.participantCount} Participants
                        </p>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-8 lg:flex-row">
                {/* Summary Section */}
                <div className="flex-1 rounded-[14px] bg-dark-1 p-6">
                    <h2 className="mb-4 text-xl font-bold text-blue-1">Summary</h2>
                    {summary ? (
                        <div className="whitespace-pre-wrap text-sm leading-relaxed">
                            {summary}
                        </div>
                    ) : (
                        <p className="text-gray-400">No summary available.</p>
                    )}
                </div>

                {/* Transcript Section */}
                <div className="flex-1 rounded-[14px] bg-dark-1 p-6">
                    <h2 className="mb-4 text-xl font-bold text-blue-1">Full Transcript</h2>
                    {transcript ? (
                        <div className="h-[500px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed pr-2 custom-scrollbar">
                            {transcript}
                        </div>
                    ) : (
                        <p className="text-gray-400">No transcript available.</p>
                    )}
                </div>
            </div>
        </section>
    );
};

export default MeetingTranscriptPage;
