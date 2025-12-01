"use client";

import Image from "next/image";

import { useState } from "react";


import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { avatarImages } from "@/constants";
import { useToast } from "./ui/use-toast";

interface MeetingCardProps {
  title: string;
  date: string;
  icon: string;
  isPreviousMeeting?: boolean;
  buttonIcon1?: string;
  buttonText?: string;
  handleClick: () => void;
  link: string;
  callId?: string;
}

const MeetingCard = ({
  icon,
  title,
  date,
  isPreviousMeeting,
  buttonIcon1,
  handleClick,
  link,
  buttonText,
  callId,
}: MeetingCardProps) => {
  const { toast } = useToast();

  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [loadingRecording, setLoadingRecording] = useState(false);


  return (
    <section className="flex min-h-[258px] w-full flex-col justify-between rounded-[14px] bg-dark-1 px-5 py-8 xl:max-w-[568px]">
      <article className="flex flex-col gap-5">
        <Image src={icon} alt="upcoming" width={28} height={28} />
        <div className="flex justify-between">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="text-base font-normal">{date}</p>
          </div>
        </div>
      </article>
      <article className={cn("flex justify-center relative", {})}>
        <div className="relative flex w-full max-sm:hidden">
          {avatarImages.map((img, index) => (
            <Image
              key={index}
              src={img}
              alt="attendees"
              width={40}
              height={40}
              className={cn("rounded-full", { absolute: index > 0 })}
              style={{ top: 0, left: index * 28 }}
            />
          ))}
          <div className="flex-center absolute left-[136px] size-10 rounded-full border-[5px] border-dark-3 bg-dark-4">
            +5
          </div>
        </div>
        {!isPreviousMeeting ? (
          <div className="flex gap-2">
            <Button onClick={handleClick} className="rounded bg-blue-1 px-6">
              {buttonIcon1 && (
                <Image src={buttonIcon1} alt="feature" width={20} height={20} />
              )}
              &nbsp; {buttonText}
            </Button>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(link);
                toast({
                  title: "Link Copied",
                });
              }}
              className="bg-dark-4 px-6"
            >
              <Image
                src="/icons/copy.svg"
                alt="feature"
                width={20}
                height={20}
              />
              &nbsp; Copy Link
            </Button>
            {buttonText === 'Play' && (
              <Button
                onClick={() => {
                  window.location.href = `/meeting/${callId}/transcript?link=${encodeURIComponent(link)}`;
                }}
                className="bg-blue-1 px-6"
              >
                View Transcript
              </Button>
            )}
          </div>
        ) : (
          <div className="flex gap-2">
            {loadingRecording ? (
              <Button className="bg-dark-4 px-6">Loading...</Button>
            ) : (
              <>
                {recordingUrl ? (
                  <a href={recordingUrl} target="_blank" rel="noreferrer">
                    <Button className="bg-green-600 px-6">View Recording</Button>
                  </a>
                ) : (
                  <Button className="bg-dark-4 px-6">No Recording</Button>
                )}
                {/* Summarize button shown whenever this is a past meeting and callId exists */}
                {callId && (
                  <Button
                    onClick={() => {
                      // Navigate to the transcript page with the video link
                      window.location.href = `/meeting/${callId}/transcript?link=${encodeURIComponent(link)}`;
                    }}
                    className="bg-blue-1 px-6"
                  >
                    View Transcript
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </article>
    </section>
  );
};

export default MeetingCard;
