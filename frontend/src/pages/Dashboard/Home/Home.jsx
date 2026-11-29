import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../../../context/AuthContext";
import API, { getErrorMessage } from "../../../utils/api";
import "./Home.css";

const Home = () => {
  const { user } = useAuth();
  const firstName = user?.firstName || "there";
  const [status, setStatus] = useState("loading");
  const [attendee, setAttendee] = useState(null);
  const [error, setError] = useState("");

  // Runs once when the page opens - ask the backend for this hacker's application status
  useEffect(() => {
    let active = true;
    API.get("/applications/me")
      .then((res) => {
        if (!active) return;
        setStatus(res.data.application?.status || "incomplete");
        setAttendee(res.data.attendee || null);
      })
      .catch((err) => {
        if (!active) return;
        setStatus("unknown");
        setError(getErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="dashboardGreeting">Hi, {firstName}!</h1>
      <p className="dashboardWelcome">Welcome to ElleHacks27</p>

      {/* QR code - only once the application is accepted */}
      {status === "accepted" && attendee && (
        <section className="checkInCard" aria-labelledby="checkInTitle">
          <div className="qrCodeDisplay" role="img" aria-label="Check-in QR code">
            <QRCodeSVG value={attendee.qrCodeId} size={160} bgColor="#fffaf7" fgColor="#10172d" />
          </div>
          <div className="checkInDetails">
            <h2 id="checkInTitle">Check-In QR CODE</h2>
            <p className="userId">USER ID: {attendee.userId}</p>
            <p className="checkInDescription">
              Show this QR code when you arrive for check-in.
            </p>
          </div>
        </section>
      )}

      {status === "accepted" && !attendee && (
        <p role="alert">Your check-in pass is unavailable. Please contact the event team.</p>
      )}

      {status === "unknown" && <p role="alert">{error}</p>}

      {/* Not accepted yet - QR code will show up once accepted */}
      {(status === "incomplete" || status === "submitted" || status === "waitlisted") && (
        <section className="checkInCard">
          <div className="checkInDetails">
            <h2>Your check-in QR code will appear here once you’re accepted!</h2>
            <Link className="checkInButton" to="/dashboard/application">
              See your application status
            </Link>
          </div>
        </section>
      )}
    </div>
  );
};

export default Home;