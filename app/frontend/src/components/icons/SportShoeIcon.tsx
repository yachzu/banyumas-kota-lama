import type { SVGProps } from 'react'

// ponytail: diekspor dari FigCraft, stroke memakai currentColor agar ikut tema.
export function SportShoeIcon({ size = 16, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.333}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path transform="matrix(0.687506 -0.726179 0.726179 0.687506 10 6.947)" d="M0 0L4.655 0" />
      <path transform="matrix(1 0 0 1 12.667 12)" d="M0 0L2 0" />
      <path
        transform="matrix(1 0 0 1 1.333 1.333)"
        d="M5 13.334L12.943 4.944C13.216 4.67 13.358 4.292 13.33 3.906C13.303 3.52 13.109 3.166 12.8 2.934L9.06 0.128C8.857 -0.02 8.588 -0.041 8.365 0.072C8.141 0.186 8 0.416 8 0.667L8 2C8 2.581 7.624 3.095 7.071 3.271L4.451 4.036C4.181 4.128 4 4.382 4 4.667C3.897 8.929 2.612 10.667 1.333 10.667C0.597 10.667 0 11.264 0 12C0 12.737 0.597 13.334 1.333 13.334L10.667 13.334"
      />
    </svg>
  )
}
