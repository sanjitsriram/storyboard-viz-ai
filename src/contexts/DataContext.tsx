import React, { createContext, useContext, useState } from "react";
import { Tables } from "@/integrations/supabase/types";

type Dataset = Tables<"datasets">;

interface DataContextType {
  currentDataset: Dataset | null;
  setCurrentDataset: (ds: Dataset | null) => void;
  parsedRows: Record<string, unknown>[];
  setParsedRows: (rows: Record<string, unknown>[]) => void;
}

const DataContext = createContext<DataContextType>({
  currentDataset: null,
  setCurrentDataset: () => {},
  parsedRows: [],
  setParsedRows: () => {},
});

export const useData = () => useContext(DataContext);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentDataset, setCurrentDataset] = useState<Dataset | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);

  return (
    <DataContext.Provider value={{ currentDataset, setCurrentDataset, parsedRows, setParsedRows }}>
      {children}
    </DataContext.Provider>
  );
};
