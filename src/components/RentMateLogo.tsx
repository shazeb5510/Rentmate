import React, { useState } from 'react';
import userLogoImg from '../assets/images/rentmate_user_logo_1792414969358.jpg';

interface RentMateLogoProps {
  className?: string;
  size?: number;
  showText?: boolean;
  textColor?: string;
}

export const RentMateLogo: React.FC<RentMateLogoProps> = ({
  className = '',
  size = 36,
  showText = false,
  textColor = 'text-white',
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Official RentMate Logo Asset provided by user */}
      {!imageError ? (
        <img
          src={userLogoImg}
          alt="RentMate Logo"
          width={size}
          height={size}
          onError={() => setImageError(true)}
          className="shrink-0 rounded-xl shadow-xs object-cover"
          style={{ width: `${size}px`, height: `${size}px` }}
          referrerPolicy="no-referrer"
        />
      ) : (
        /* Vector fallback matching user's exact logo (sky blue + cycle arrows + RM monogram) */
        <svg
          width={size}
          height={size}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 rounded-xl shadow-xs"
        >
          {/* Sky Blue Background */}
          <rect width="100" height="100" rx="22" fill="#42B0FE" />

          {/* Top Arrow arc (clockwise cycle) */}
          <path
            d="M 23 23 C 31 14, 42 9, 54 9 C 68 9, 79 16, 84 27"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="78,35 86,22 72,25" fill="white" />

          {/* Bottom Arrow arc (clockwise cycle) */}
          <path
            d="M 77 77 C 69 86, 58 91, 46 91 C 32 91, 21 84, 16 73"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="22,65 14,78 28,75" fill="white" />

          {/* Stylized RM Monogram */}
          <text
            x="50"
            y="58"
            fill="white"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="28"
            textAnchor="middle"
            letterSpacing="-1"
          >
            RM
          </text>
        </svg>
      )}

      {showText && (
        <span className={`text-xl font-bold tracking-tight font-sans ${textColor}`}>
          Rent<span className="text-sky-400">Mate</span>
        </span>
      )}
    </div>
  );
};
