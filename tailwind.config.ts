
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      screens: {
        xs: "375px",
      },
      colors: {
        neutral: {
          50: "#fafafa",
          100: "#f5f5f5",
          200: "#e5e5e5",
          300: "#d4d4d4",
          400: "#a3a3a3",
          500: "#737373",
          600: "#525252",
          700: "#404040",
          800: "#262626",
          900: "#171717",
          950: "#0a0a0a",
        },
        scoring: {
          excellent: "hsl(var(--scoring-excellent) / <alpha-value>)",
          good: "hsl(var(--scoring-good) / <alpha-value>)",
          average: "hsl(var(--scoring-average) / <alpha-value>)",
          poor: "hsl(var(--scoring-poor) / <alpha-value>)",
          critical: "hsl(var(--scoring-critical) / <alpha-value>)",
          neutral: "hsl(var(--scoring-neutral) / <alpha-value>)",
        },
        category: {
          medicine: "hsl(var(--category-medicine) / <alpha-value>)",
          "medicine-light": "hsl(var(--category-medicine-light) / <alpha-value>)",
          cosmetic: "hsl(var(--category-cosmetic) / <alpha-value>)",
          "cosmetic-light": "hsl(var(--category-cosmetic-light) / <alpha-value>)",
          skin: "hsl(var(--category-skin) / <alpha-value>)",
          "skin-light": "hsl(var(--category-skin-light) / <alpha-value>)",
          hair: "hsl(var(--category-hair) / <alpha-value>)",
          "hair-light": "hsl(var(--category-hair-light) / <alpha-value>)",
        },
        wellness: {
          streak: "hsl(var(--wellness-streak))",
          "streak-fg": "hsl(var(--wellness-streak-fg))",
          "hero-from": "hsl(var(--wellness-hero-from))",
          "hero-via": "hsl(var(--wellness-hero-via))",
          "hero-to": "hsl(var(--wellness-hero-to))",
        },
        success: "hsl(var(--success))",
        warning: "hsl(var(--warning))",
        error: "hsl(var(--error))",
        info: "hsl(var(--info))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Display sizes (for hero sections, large headings)
        'display-2xl': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '800' }], // 60px
        'display-xl': ['3rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '700' }],      // 48px
        'display-lg': ['2.25rem', { lineHeight: '1.2', letterSpacing: '-0.01em', fontWeight: '700' }],   // 36px
        'display-md': ['1.875rem', { lineHeight: '1.2', letterSpacing: '-0.01em', fontWeight: '600' }],  // 30px
        
        // Heading sizes (for section headers, card titles)
        'heading-xl': ['1.5rem', { lineHeight: '1.3', fontWeight: '600' }],    // 24px
        'heading-lg': ['1.25rem', { lineHeight: '1.4', fontWeight: '600' }],   // 20px
        'heading-md': ['1.125rem', { lineHeight: '1.4', fontWeight: '600' }],  // 18px
        'heading-sm': ['1rem', { lineHeight: '1.4', fontWeight: '600' }],      // 16px
        
        // Body text (for content, descriptions)
        'body-lg': ['1.125rem', { lineHeight: '1.6', fontWeight: '400' }],     // 18px
        'body-md': ['1rem', { lineHeight: '1.5', fontWeight: '400' }],         // 16px
        'body-sm': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],     // 14px
        'body-xs': ['0.75rem', { lineHeight: '1.4', fontWeight: '400' }],      // 12px
        
        // Label text (for forms, UI elements)
        'label-lg': ['1rem', { lineHeight: '1.4', fontWeight: '500' }],        // 16px
        'label-md': ['0.875rem', { lineHeight: '1.4', fontWeight: '500' }],    // 14px
        'label-sm': ['0.75rem', { lineHeight: '1.4', fontWeight: '500' }],     // 12px
      },
      boxShadow: {
        'none': 'none',
        'xs': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'sm': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        'DEFAULT': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'md': '0 6px 16px -6px rgb(0 0 0 / 0.1)',
        'lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        'xl': '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
        'card': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        'elevated': '0 4px 16px -4px rgb(0 0 0 / 0.1)',
      },
      borderRadius: {
        'none': '0px',
        'xs': '2px',
        'sm': '4px',
        'DEFAULT': '6px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
        '2xl': '20px',
        'full': '9999px',
      },
      zIndex: {
        sticky: '40',
        nav: '50',
        dropdown: '60',
        banner: '80',
        sheet: '100',
        modal: '120',
        'modal-elevated': '140',
        alert: '160',
        popup: '180',
        toast: '200',
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "gradient": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        "slide-up": {
          from: { transform: "translateY(100%)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "scale-in": {
          from: { transform: "scale(0.95)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        "shimmer": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "gradient": "gradient 8s linear infinite",
        "slide-up": "slide-up 0.4s ease-out",
        "fade-in": "fade-in 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "shimmer": "shimmer 2s infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
};

export default config;
