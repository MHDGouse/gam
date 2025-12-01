'use client';

import { useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useGetCalls } from '@/hooks/useGetCalls';
import { Call } from '@stream-io/video-react-sdk';
import Loader from './Loader';
import Link from 'next/link';

const UpcomingMeetingCalendar = () => {
    const { upcomingCalls, isLoading } = useGetCalls();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());

    if (isLoading) return <Loader />;

    // Filter calls for the selected date
    const callsForSelectedDate = upcomingCalls?.filter((call: Call) => {
        const callDate = new Date(call.state.startsAt!);
        return (
            callDate.getDate() === selectedDate.getDate() &&
            callDate.getMonth() === selectedDate.getMonth() &&
            callDate.getFullYear() === selectedDate.getFullYear()
        );
    });

    // Get all dates that have meetings to highlight them
    const meetingDates = upcomingCalls?.map((call: Call) => new Date(call.state.startsAt!)) || [];

    return (
        <div className="flex flex-col gap-5 xl:flex-row">
            <div className="flex w-full flex-col gap-5 xl:max-w-[400px]">
                <h2 className="text-xl font-bold text-white">Calendar</h2>
                <div className="rounded-[14px] bg-dark-1 p-4">
                    <DatePicker
                        selected={selectedDate}
                        onChange={(date: Date) => setSelectedDate(date)}
                        inline
                        highlightDates={meetingDates}
                        calendarClassName="bg-dark-1 text-white border-none"
                        dayClassName={(date) =>
                            meetingDates.some(d => d.toDateString() === date.toDateString())
                                ? "bg-blue-1 text-white rounded-full"
                                : "text-white hover:bg-dark-3 rounded-full"
                        }
                    />
                </div>
            </div>

            <div className="flex w-full flex-col gap-5">
                <h2 className="text-xl font-bold text-white">
                    Meetings for {selectedDate.toLocaleDateString()}
                </h2>

                <div className="flex flex-col gap-4">
                    {callsForSelectedDate && callsForSelectedDate.length > 0 ? (
                        callsForSelectedDate.map((call: Call) => (
                            <div
                                key={call.id}
                                className="flex w-full flex-col gap-2 rounded-[14px] bg-dark-1 p-5"
                            >
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold text-white">
                                        {call.state.custom.description || 'No Description'}
                                    </h3>
                                    <p className="text-sm text-sky-1">
                                        {new Date(call.state.startsAt!).toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </p>
                                </div>
                                <div className="flex items-center justify-between">
                                    <p className="text-sm text-gray-400">ID: {call.id}</p>
                                    <Link
                                        href={`/meeting/${call.id}`}
                                        className="rounded bg-blue-1 px-4 py-2 text-sm font-semibold text-white"
                                    >
                                        Join
                                    </Link>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="text-center text-gray-400">No meetings scheduled for this day.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UpcomingMeetingCalendar;
