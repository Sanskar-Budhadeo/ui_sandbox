import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

const PORTALS = [
  "clinic-admin",
  "doctor",
  "staff",
  "admin",
  "consumer",
  "gp",
  "gp-derma",
  "academy",
  "kiosk",
  "dermatoscope",
];

// Architecture Phase 4: Enforce strict boundaries between portals.
// No portal may import from a sibling portal. All cross-portal code must live in @/shared/.
const portalBoundaryConfigs = PORTALS.map((portal) => {
  const siblings = PORTALS.filter((p) => p !== portal);
  return {
    files: [`src/${portal}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: siblings.map((sibling) => ({
            group: [
              `@/${sibling}`,
              `@/${sibling}/*`,
              `../*/${sibling}`,
              `../*/${sibling}/*`,
              `../../${sibling}`,
              `../../${sibling}/*`,
              `../../../*/${sibling}/*`,
            ],
            message: `Cross-portal boundary violation: "${portal}" cannot import from sibling portal "${sibling}". Extract shared modules to "@/shared/" instead.`,
          })),
        },
      ],
    },
  };
});

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // Prevent doubled page titles: the portal top bar already shows the screen
    // name, so page screens must not render their own visibly styled <h1>.
    // Use PageHeader (src/components/layout/PageHeader.tsx) — it renders an
    // sr-only <h1> plus the description/actions row.
    files: [
      "src/clinic-admin/pages/**/*.tsx",
      "src/doctor/pages/**/*.tsx",
      "src/staff/pages/**/*.tsx",
      "src/consumer/pages/**/*.tsx",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXElement[openingElement.name.name='h1'] JSXAttribute[name.name='className'] Literal[value=/text-(lg|xl|2xl|3xl|4xl|heading)/]",
          message:
            "Do not render a visible <h1> in a page — the portal header already shows the title. Use PageHeader from @/components/layout/PageHeader (it renders an sr-only heading).",
        },
      ],
    },
  },
  ...portalBoundaryConfigs
);
