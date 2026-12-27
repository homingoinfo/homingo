import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, File } from 'lucide-react';
import { exportToCSV, exportToPDF, exportToXLSX, exportToDOCX, ExportColumn } from '@/lib/adminExport';

interface ExportDropdownProps {
  data: any[];
  filename: string;
  columns: ExportColumn[];
  title?: string;
}

const ExportDropdown = ({ data, filename, columns, title }: ExportDropdownProps) => {
  if (!data || data.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1">
          <Download className="w-4 h-4" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportToCSV(data, filename, columns)} className="gap-2">
          <FileText className="w-4 h-4" /> CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportToXLSX(data, filename, columns, title)} className="gap-2">
          <FileSpreadsheet className="w-4 h-4" /> Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportToPDF(data, filename, columns, title)} className="gap-2">
          <File className="w-4 h-4" /> PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportToDOCX(data, filename, columns, title)} className="gap-2">
          <FileText className="w-4 h-4" /> Document (.doc)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportDropdown;
