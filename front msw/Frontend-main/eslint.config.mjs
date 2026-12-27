import globals from "globals";
import pluginJs from "@eslint/js";
import pluginReactConfig from "eslint-plugin-react/configs/recommended.js";


export default [
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser },
    settings: { react: { version: "detect" } },
  },
  pluginJs.configs.recommended,
  pluginReactConfig,
  { files: ["src/**/*.jsx"], rules: { "react/react-in-jsx-scope": "off" } },
];