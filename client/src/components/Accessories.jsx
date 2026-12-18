// Accessories drawn on the worm's head, in the same coordinates as SnakeHead (centre 184,98; radius 60; facing right).
export default function AccessoryShape({ id }) {
  switch (id) {
    case 'glasses':
      return (
        <g fill="rgba(190,230,255,.25)" stroke="#5a3418" strokeWidth="5">
          <circle cx="180" cy="89" r="23" /><circle cx="224" cy="89" r="20" />
          <path d="M202 85 q2-5 3 0 M157 86 L128 78" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'shades':
      return (
        <g stroke="#0d0d12" strokeWidth="4" strokeLinejoin="round">
          <path d="M157 73 H202 Q203 109 181 109 Q158 109 157 73Z M204 73 H244 Q244 106 224 106 Q205 106 204 73Z" fill="#23232e" />
          <path d="M202 76 H205 M157 76 L128 72" fill="none" />
          <path d="M165 81 h12 M212 81 h10" stroke="#fff" opacity=".6" strokeLinecap="round" />
        </g>
      );
    case 'scarf':
      return (
        <g stroke="#1f6b34" strokeWidth="3" strokeLinejoin="round">
          <path d="M150 146 L128 184 Q146 190 160 176 L170 156Z" fill="#2f9e4f" />
          <path d="M132 135 Q180 176 236 135 Q240 150 230 157 Q182 190 138 156 Q128 148 132 135Z" fill="#3fbd63" />
          <path d="M160 160 q10-4 16 6 q-12 4-16-6z M198 166 q8-10 18-6 q-6 10-18 6z" fill="#9be08a" strokeWidth="2" />
        </g>
      );
    case 'bowtie':
      return (
        <g transform="translate(190 160)" fill="#e0362c" stroke="#8f1d16" strokeWidth="3" strokeLinejoin="round">
          <path d="M0 0 L-30-16 V17Z M0 0 L30-16 V17Z" /><rect x="-8" y="-9" width="16" height="18" rx="5" fill="#ff6a5e" />
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M126 100 Q124 30 188 32 Q236 34 244 72" fill="none" stroke="#2b3a67" strokeWidth="10" strokeLinecap="round" />
          <rect x="111" y="84" width="30" height="46" rx="14" fill="#4c6ef5" stroke="#2b3a67" strokeWidth="4" />
          <path d="M120 96 v22" stroke="#a5b8ff" strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}
