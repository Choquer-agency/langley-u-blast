"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar-03-utils/calendar";
import { ScrollArea } from "@/components/ui/scroll-area";

export const title = "Calendar as Appointment Picker";

const key = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
type Availability = {times: string[]; message: string};

export default function CalendarThree() {
  const input = document.querySelector<HTMLInputElement>("#day")!;
  const today = new Date(input.min+"T12:00:00");
  const last = new Date(today);
  last.setDate(last.getDate()+60);
  const [date, setDate] = useState(() => new Date(input.value+"T12:00:00"));
  const [selectedTime, setSelectedTime] = useState("");
  const [{times,message}, setAvailability] = useState<Availability>({times:[], message:"Checking availability…"});
  useEffect(() => {
    const sync = () => {
      setAvailability(JSON.parse(input.dataset.availability!));
      setSelectedTime("");
    };
    if (input.dataset.availability) sync();
    input.addEventListener("availability", sync);
    return () => input.removeEventListener("availability", sync);
  }, [input]);
  return <section className="appointment-picker" aria-label="Choose a date and time">
    <div className="month-panel">
      <Calendar mode="single" required selected={date} defaultMonth={date} today={today}
        startMonth={today} endMonth={last} disabled={[{before:today},{after:last},{dayOfWeek:[0]}]}
        onSelect={day => {
          setDate(day);
          input.value = key(day);
          input.dispatchEvent(new Event("change",{bubbles:true}));
        }} />
    </div>
    <div className="time-panel">
      <h3 id="slot-heading">Available Times</h3>
      <p className="timezone">{date.toLocaleDateString("en-CA",{weekday:"short",month:"short",day:"numeric"})} · Pacific time</p>
      <p role="status" className="slot-status">{message}</p>
      <ScrollArea id="openings" role="group" aria-labelledby="slot-heading">
        {times.map(time => <Button key={time} aria-pressed={selectedTime===time} onClick={()=>{
          setSelectedTime(time);
          const start = document.querySelector<HTMLInputElement>("#start")!;
          start.value = time;
          start.dispatchEvent(new Event("change",{bubbles:true}));
        }}>{new Date(time).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",hour12:true})}</Button>)}
      </ScrollArea>
    </div>
  </section>;
}
