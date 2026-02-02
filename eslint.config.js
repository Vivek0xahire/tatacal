module.exports = [
    {
        files: ["**/*.js", "**/*.jsx"],
        languageOptions: {
            ecmaVersion: 2021,
            sourceType: "module",
            parserOptions: {
                ecmaFeatures: {
                    jsx: true
                }
            }
        },
        plugins: {
            react: require('eslint-plugin-react')
        },
        rules: {
            "no-unused-vars": "error",
            "react/prop-types": "off",
            "react/react-in-jsx-scope": "off",
            "react/jsx-uses-react": "error",
            "react/jsx-uses-vars": "error"
        },
        settings: {
            react: {
                version: "detect"
            }
        }
    }
];
