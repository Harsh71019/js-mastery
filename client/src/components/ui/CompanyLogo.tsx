import React from 'react'

interface CompanyLogoProps {
  readonly slug: string
  readonly size?: number
  readonly className?: string
  readonly fallbackColor?: string
}

/**
 * Compact inline SVG marks for the 10 tracked tech companies.
 * Zero external requests, crisp at 11–18px on dark surfaces.
 */
export const CompanyLogo = ({
  slug,
  size = 12,
  className = '',
  fallbackColor = 'currentColor',
}: CompanyLogoProps): React.JSX.Element => {
  const s = slug.toLowerCase()
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    'aria-hidden': true as const,
    className: `shrink-0 ${className}`.trim(),
  }

  switch (s) {
    case 'google':
      return (
        <svg {...props}>
          <path
            d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3Z"
            fill="#4285F4"
          />
          <path
            d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.7 8.1 22 12 22Z"
            fill="#34A853"
          />
          <path
            d="M6.3 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H3C2.4 8.9 2 10.4 2 12s.4 3.1 1 4.4l3.3-2.6Z"
            fill="#FBBC05"
          />
          <path
            d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.3 3 7.6l3.3 2.6C7.1 7.8 9.3 6 12 6Z"
            fill="#EA4335"
          />
        </svg>
      )

    case 'amazon':
      return (
        <svg {...props}>
          <path
            d="M15.8 13.4c0 .9-.2 1.7-.6 2.3-.5.7-1.2 1.1-2 1.1-1.1 0-1.7-.8-1.7-2 0-2.3 2.1-2.7 4.3-2.7v1.3Zm2.8 4.4c-.2.2-.5.2-.7.1-.9-.8-1.1-1.1-1.6-1.9-1.5 1.5-2.6 2-4.6 2-2.3 0-4.2-1.5-4.2-4.4 0-2.3 1.2-3.8 3-4.6 1.5-.7 3.6-.8 5.2-1v-.4c0-.7.1-1.6-.4-2.2-.4-.5-1.1-.8-1.7-.8-1.2 0-2.2.6-2.5 1.8-.1.3-.3.5-.6.5l-3-.3c-.3-.1-.5-.3-.4-.6C6.7 3.8 9.1 2.6 11.9 2.6c1.4 0 3.3.4 4.4 1.5 1.4 1.3 1.3 3.1 1.3 5v4.6c0 1.4.6 2 1.1 2.7.2.3.2.6 0 .7-.5.4-1.3 1.1-1.7 1.4l-.4-.7Z"
            fill="#f5f5f5"
          />
          <path
            d="M3.2 18.8c3 2.2 6.8 3.2 10.6 2.6 2.5-.4 4.9-1.3 6.8-2.8.3-.2.6.1.3.4-1.8 2.1-4.8 3.5-8 3.8-3.6.3-7.3-.7-10-3.4-.2-.2 0-.8.3-.6Z"
            fill="#FF9900"
          />
          <path
            d="M21.4 17.6c-.4-.5-2.3-.2-3.2-.1-.3 0-.3-.2-.1-.4 1.6-1.1 4.1-.8 4.4-.4.3.4-.1 3-1.5 4.2-.2.2-.4.1-.3-.2.3-.8 1-2.6.7-3.1Z"
            fill="#FF9900"
          />
        </svg>
      )

    case 'meta':
      return (
        <svg {...props}>
          <path
            d="M6.8 7.5c-2.6 0-4.3 2.5-4.3 5.5 0 2.5 1.2 4 3 4 1.6 0 2.8-1.3 4.3-4l1.1-2c1.5 2.7 2.8 6 5.2 6 2 0 3.4-1.7 3.4-4.3 0-3-1.7-5.2-4-5.2-1.5 0-2.6.9-3.9 3.1l-.4.7c-.9-1.5-1.9-3.8-4.4-3.8Zm0 2c1.2 0 1.9 1.2 2.8 2.8l.4.7c-1.3 2.3-2.1 2.9-3.2 2.9-1 0-1.7-.9-1.7-2.6 0-2 1-3.8 1.7-3.8Zm8.7 0c1.3 0 2.3 1.4 2.3 3.4 0 1.6-.7 2.6-1.7 2.6-1.2 0-2-1.4-3.2-3.7l-.1-.2c1-1.6 1.7-2.1 2.7-2.1Z"
            fill="#0866FF"
          />
        </svg>
      )

    case 'apple':
      return (
        <svg {...props}>
          <path
            d="M16.5 12.6c0-2.1 1.7-3.2 1.8-3.2-1-1.5-2.5-1.7-3.1-1.7-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.7.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2 .8-1.2 1.2-2.4 1.2-2.4-.1 0-2.4-.9-2.4-3.6ZM14.4 6.3c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.5.6-1 1.7-.9 2.6 1 .1 2-.5 2.6-1.2Z"
            fill="#e4e4e7"
          />
        </svg>
      )

    case 'netflix':
      return (
        <svg {...props}>
          <path d="M6 3h3.5l5 12.4V3H18v18h-3.4L9.5 8.5V21H6V3Z" fill="#E50914" />
        </svg>
      )

    case 'microsoft':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="8.5" height="8.5" fill="#F25022" />
          <rect x="12.5" y="3" width="8.5" height="8.5" fill="#7FBA00" />
          <rect x="3" y="12.5" width="8.5" height="8.5" fill="#00A4EF" />
          <rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#FFB900" />
        </svg>
      )

    case 'uber':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
          <path d="M8.5 7.5v5.6a3.5 3.5 0 0 0 7 0V7.5" stroke="#f5f5f5" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )

    case 'airbnb':
      return (
        <svg {...props}>
          <path
            d="M12 3.2c-1.5 0-2.6 1.1-3.3 2.5L4.5 14c-1 2-1.1 3.7 0 5.1.8 1 2 1.6 3.3 1.6 1.6 0 3-.9 4.2-2.4 1.2 1.5 2.6 2.4 4.2 2.4 1.3 0 2.5-.6 3.3-1.6 1.1-1.4 1-3.1 0-5.1l-4.2-8.3c-.7-1.4-1.8-2.5-3.3-2.5Zm0 12.6c-1.1-1.4-1.6-2.5-1.6-3.4 0-1 .7-1.7 1.6-1.7s1.6.7 1.6 1.7c0 .9-.5 2-1.6 3.4Z"
            stroke="#FF5A5F"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      )

    case 'stripe':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#635BFF" />
          <path
            d="M11.6 9.8c0-.7.6-1 1.5-1 1.3 0 2.9.4 4.1 1V6.5c-1.4-.5-2.7-.8-4.1-.8-3.4 0-5.6 1.8-5.6 4.7 0 4.6 6.3 3.8 6.3 5.8 0 .8-.7 1.1-1.7 1.1-1.5 0-3.3-.6-4.8-1.4v3.4c1.6.7 3.3 1 4.8 1 3.5 0 5.9-1.7 5.9-4.7 0-4.9-6.4-4-6.4-5.8Z"
            fill="#ffffff"
          />
        </svg>
      )

    case 'bloomberg':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="#F59E0B" />
          <path
            d="M8.5 6.8h4.1c2 0 3.3 1 3.3 2.7 0 1-.5 1.8-1.4 2.2 1.2.4 1.8 1.3 1.8 2.5 0 1.9-1.4 3-3.6 3H8.5V6.8Zm2.4 4h1.6c.7 0 1.1-.4 1.1-1s-.4-.9-1.1-.9h-1.6v1.9Zm0 4.3h1.8c.8 0 1.2-.4 1.2-1.1s-.4-1.1-1.2-1.1h-1.8v2.2Z"
            fill="#111111"
          />
        </svg>
      )

    case 'tcs':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#EC4899" />
          <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">T</text>
        </svg>
      )

    case 'infosys':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#007CC3" />
          <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">In</text>
        </svg>
      )

    case 'wipro':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" fill="#18181b" stroke="#A855F7" strokeWidth="1.8" />
          <circle cx="9.2" cy="9.2" r="1.5" fill="#22C55E" />
          <circle cx="14.8" cy="9.2" r="1.5" fill="#3B82F6" />
          <circle cx="14.8" cy="14.8" r="1.5" fill="#F59E0B" />
          <circle cx="9.2" cy="14.8" r="1.5" fill="#EC4899" />
        </svg>
      )

    case 'cognizant':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#0891B2" />
          <path d="M15.8 8.7a5 5 0 1 0 0 6.6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )

    case 'zoho':
      return (
        <svg {...props}>
          <rect x="2.5" y="6.5" width="9" height="11" rx="2" fill="#EF4444" />
          <rect x="12.5" y="6.5" width="9" height="11" rx="2" fill="#22C55E" />
          <text x="7" y="14.5" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="700" fontFamily="system-ui, sans-serif">Z</text>
          <text x="17" y="14.5" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="700" fontFamily="system-ui, sans-serif">O</text>
        </svg>
      )

    case 'flipkart':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#FACC15" />
          <text x="12" y="16" textAnchor="middle" fill="#1D4ED8" fontSize="11.5" fontWeight="800" fontFamily="system-ui, sans-serif">F</text>
        </svg>
      )

    case 'swiggy':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#FC8019" />
          <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="800" fontFamily="system-ui, sans-serif">S</text>
        </svg>
      )

    case 'razorpay':
      return (
        <svg {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#072654" />
          <path d="M13.8 5.5 8 13h4l-1.8 5.5L16.5 11h-4l1.3-5.5Z" fill="#3395FF" />
        </svg>
      )

    case 'phonepe':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" fill="#5F259F" />
          <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="system-ui, sans-serif">₹</text>
        </svg>
      )

    case 'atlassian':
      return (
        <svg {...props}>
          <path d="M8.1 11.4c-.4-.5-1.1-.4-1.4.2L3.1 19a.7.7 0 0 0 .6 1h5c.3 0 .6-.2.7-.5 1.1-2.3.4-5.9-1.3-8.1Z" fill="#2684FF" />
          <path d="M12.6 4.4c-1.5 2.4-1.7 5.5-.5 8.1l3.3 7c.1.3.4.5.7.5h4.2a.7.7 0 0 0 .6-1L13.9 4.4c-.3-.6-1-.6-1.3 0Z" fill="#0052CC" />
        </svg>
      )

    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="5" fill={fallbackColor} />
        </svg>
      )
  }
}
