import { createContext, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";

const SettingsContext = createContext({
  toggleSettingsMode: () => {},
});

SettingsProvider.propTypes = {
  children: PropTypes.node,
};

function SettingsProvider({ children }) {
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem("msw-theme") === "dark" ? "dark" : "light");
  useEffect(() => { localStorage.setItem("msw-theme", themeMode); }, [themeMode]);
  const onToggleMode = useMemo(
    () => ({
      toggleThemeMode: () =>
        setThemeMode((prevMode) => (prevMode === "dark" ? "light" : "dark")),
    }),
    [setThemeMode]
  );

  return (
    <SettingsContext.Provider value={{ themeMode, onToggleMode }}>
      {children}
    </SettingsContext.Provider>
  );
}

export { SettingsProvider, SettingsContext };
