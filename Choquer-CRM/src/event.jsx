import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, Check, LoaderCircle } from "lucide-react";
import logo from "../assets/client-logo.png";
import { requestId } from "../shared/ids.mjs";
import "./event.css";

function EventForm() {
  const [type, setType] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");
  const submissionId = useRef(requestId());
  const success = useRef();
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/event", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, rep: new URLSearchParams(location.search).get("rep") || "", submissionId: submissionId.current }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "We couldn’t save your details. Please try again.");
      setComplete(true);
      requestAnimationFrame(() => success.current?.focus());
    } catch (error) { setError(error.message || "Please check your connection and try again."); }
    finally { setBusy(false); }
  }
  return <main className="event-page">
    <header className="event-header"><img src={logo} alt="Hygrozyme" /></header>
    <section className="event-card">
      {complete ? <div className="event-success" tabIndex={-1} ref={success}>
        <span className="event-success-icon"><Check size={30}/></span>
        <p className="event-eyebrow">YOU’RE ALL SET</p>
        <h1>Thanks for<br/>connecting.</h1>
        <p>We’ve received your details. Our team will follow up after the show.</p>
        <a href="https://hygrozyme.com/" className="event-submit">Visit Hygrozyme <ArrowUpRight size={21}/></a>
      </div> : <>
        <p className="event-eyebrow">LET’S STAY IN TOUCH</p>
        <h1>Good to<br/>connect.</h1>
        <p className="event-intro">Leave your details and we’ll follow up after the show.</p>
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="event-fields">
            <div className="event-field"><label htmlFor="event-name">Name <span aria-hidden="true">*</span></label><input id="event-name" name="name" autoComplete="name" maxLength={400} required placeholder="Your full name"/></div>
            <div className="event-field"><label htmlFor="event-email">Email <span aria-hidden="true">*</span></label><input id="event-email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} required placeholder="you@company.com"/></div>
            <div className="event-field"><label htmlFor="event-phone">Phone <span aria-hidden="true">*</span></label><input id="event-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={80} required placeholder="Include country code"/></div>
            <div className="event-location">
              <div className="event-field"><label htmlFor="event-country">Country <span aria-hidden="true">*</span></label><input id="event-country" name="country" autoComplete="country-name" maxLength={100} required placeholder="Country"/></div>
              <div className="event-field"><label htmlFor="event-region">State / Province <small>Optional</small></label><input id="event-region" name="stateProvince" autoComplete="address-level1" maxLength={100} placeholder="State or province"/></div>
            </div>
            <fieldset className="event-type"><legend>I’m a… <span aria-hidden="true">*</span></legend>
              <div className="event-type-options">{["Store","Cultivator","Other"].map(value=><label key={value} className={type===value ? "selected" : ""}><input type="radio" name="businessType" value={value} checked={type===value} required onChange={()=>setType(value)}/><span>{value}</span></label>)}</div>
            </fieldset>
            {type==="Other" && <div className="event-field"><label htmlFor="event-other">Tell us a little more <span aria-hidden="true">*</span></label><input id="event-other" name="businessDetails" maxLength={300} required placeholder="What best describes your business?"/></div>}
            <div className="event-field"><label htmlFor="event-inquiry">Inquiry <small>Optional</small></label><textarea id="event-inquiry" name="inquiry" maxLength={2000} rows={3} placeholder="Anything you’d like us to follow up on?"/></div>
            <div className="event-honey" aria-hidden="true"><label htmlFor="event-website">Website</label><input id="event-website" name="website" tabIndex={-1} autoComplete="off"/></div>
            {error && <p className="event-error" role="alert">{error}</p>}
            <button type="submit" className="event-submit">{busy ? <>Sending… <LoaderCircle className="event-spinner" size={21}/></> : <>Send my details <ArrowUpRight size={21}/></>}</button>
            <p className="event-privacy">We’ll use your details to follow up on your enquiry.</p>
          </fieldset>
        </form>
      </>}
    </section>
    <footer className="event-footer">Hygrozyme <span>·</span> Growing together.</footer>
  </main>;
}
createRoot(document.getElementById("root")).render(<EventForm/>);
