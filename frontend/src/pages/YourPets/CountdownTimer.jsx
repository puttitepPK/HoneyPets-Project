import React, { useState, useEffect } from "react";

/**
 * Reusable countdown timer component
 * Updates every second and shows time remaining or completion status
 * Supports both booking countdowns and general target date countdowns
 */
const CountdownTimer = ({ checkInDate, checkOutDate, targetDate, label: customLabel, compact = false }) => {
  const [timeLeft, setTimeLeft] = useState("");
  const [label, setLabel] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    // Support for general target date countdown (like pet deletion)
    if (targetDate) {
      const updateTargetCountdown = () => {
        const now = new Date();
        const target = new Date(targetDate);
        const timeDiff = target - now;

        if (timeDiff <= 0) {
          setIsCompleted(true);
          setLabel(customLabel || "เสร็จสิ้น");
          setTimeLeft("");
          return;
        }

        // Format time
        const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);

        setLabel(customLabel || "เหลือเวลา");
        setIsCompleted(false);

        if (compact) {
          // Compact format: "2:45:30"
          if (days > 0) {
            setTimeLeft(`${days} วัน ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
          } else {
            setTimeLeft(`${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
          }
        } else {
          // Full format
          setTimeLeft(`${days} วัน ${hours} ชั่วโมง ${minutes} นาที ${seconds} วินาที`);
        }
      };

      updateTargetCountdown();
      const interval = setInterval(updateTargetCountdown, 1000);
      return () => clearInterval(interval);
    }

    // Original booking countdown logic
    if (!checkInDate || !checkOutDate) return;

    const updateCountdown = () => {
      const now = new Date();
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkOutDate);

      // Check if checkout has passed
      if (now >= checkOut) {
        setIsCompleted(true);
        setLabel("ออกพักแล้ว");
        setTimeLeft("");
        return;
      }

      // Determine target date and label
      let targetDate, labelText;
      if (now < checkIn) {
        targetDate = checkIn;
        labelText = "เหลือเวลาเข้าพัก";
      } else {
        targetDate = checkOut;
        labelText = "เหลือเวลาออกพัก";
      }

      // Calculate time difference
      const timeDiff = targetDate - now;

      if (timeDiff <= 0) {
        setTimeLeft("0 วินาที");
        setLabel("เข้าพักแล้ว");
        setIsCompleted(false);
        return;
      }

      // Format time
      const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);

      setLabel(labelText);
      setIsCompleted(false);

      if (compact) {
        // Compact format: "3 วัน 2:45:30"
        setTimeLeft(
          `${days} วัน ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
        );
      } else {
        // Full format: "3 วัน 2 ชั่วโมง 45 นาที 30 วินาที"
        setTimeLeft(`${days} วัน ${hours} ชั่วโมง ${minutes} นาที ${seconds} วินาที`);
      }
    };

    // Initial update
    updateCountdown();

    // Set interval for updates every second
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [checkInDate, checkOutDate, targetDate, customLabel, compact]);

  if (isCompleted) {
    return (
      <div style={{ textAlign: "center" }}>
        <p
          style={{
            fontSize: "12px",
            color: "#92400e",
            fontWeight: "600",
            margin: "0 0 6px 0",
          }}
        >
          ⏱️ {label}
        </p>
        <p
          style={{
            fontSize: "13px",
            color: "#78350f",
            fontWeight: "bold",
            margin: 0,
          }}
        >
          ✓ สำเร็จ
        </p>
      </div>
    );
  }

  return (
    <div style={{ textAlign: compact ? "left" : "center" }}>
      {compact ? (
        // Compact mode for badges
        <span style={{ fontSize: "11px", fontWeight: "bold" }}>
          {timeLeft}
        </span>
      ) : (
        // Full mode for cards
        <>
          <p
            style={{
              fontSize: "12px",
              color: "#92400e",
              fontWeight: "600",
              margin: "0 0 6px 0",
            }}
          >
            ⏱️ {label}
          </p>
          <p
            style={{
              fontSize: "13px",
              color: "#78350f",
              fontWeight: "bold",
              margin: 0,
            }}
          >
            {timeLeft}
          </p>
        </>
      )}
    </div>
  );
};

export default CountdownTimer;