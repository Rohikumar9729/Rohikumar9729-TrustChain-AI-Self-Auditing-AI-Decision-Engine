import { createContext, useContext, useState } from "react";

const TabsContext = createContext(null);

export function Tabs({ defaultValue, children, ...props }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <TabsContext.Provider value={{ value, setValue }}>
      <div {...props}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ className = "", ...props }) {
  return <div role="tablist" className={className} {...props} />;
}

export function TabsTrigger({ value, className = "", children, ...props }) {
  const tabs = useContext(TabsContext);
  if (!tabs) throw new Error("TabsTrigger must be used inside Tabs.");
  const active = tabs.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      data-state={active ? "active" : "inactive"}
      className={className}
      onClick={() => tabs.setValue(value)}
      {...props}
    >
      {children}
    </button>
  );
}

export function TabsContent({ value, className = "", ...props }) {
  const tabs = useContext(TabsContext);
  if (!tabs) throw new Error("TabsContent must be used inside Tabs.");
  return <div role="tabpanel" hidden={tabs.value !== value} className={className} {...props} />;
}
