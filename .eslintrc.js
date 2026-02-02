module.exports = {
  extends: ["expo", "plugin:react/recommended"],
  plugins: ["react", "react-native"],
  rules: {
    "no-unused-vars": "error",
    "react/prop-types": "off",
    "react/react-in-jsx-scope": "off"
  },
  settings: {
    react: {
      version: "detect"
    }
  }
};
