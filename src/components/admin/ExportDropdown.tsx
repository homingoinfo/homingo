import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, File } from 'lucide-react';
import type { ExportColumn } from '@/lib/adminExportConfig';
import { useToast } from '@/hooks/use-toast';

interface ExportDropdownProps {
  data: unknown[];
  filename: string;
  columns: ExportColumn[];
  title?: string;
}

const ExportDropdown = ({ data, filename, columns, title }: ExportDropdownProps) => {
  const { toast } = useToast();

  if (!data || data.length === 0) return null;

  const handleExport = async (format: 'csv' | 'xlsx' | 'pdf' | 'docx') => {
    try {
      const {
        exportToCSV,
        exportToDOCX,
        exportToPDF,
        exportToXLSX,
      } = await import('@/lib/adminExport');

      switch (format) {
        case 'csv':
          exportToCSV(data, filename, columns);
          break;
        case 'xlsx':
          exportToXLSX(data, filename, columns, title);
          break;
        case 'pdf':
          exportToPDF(data, filename, columns, title);
          break;
        case 'docx':
          exportToDOCX(data, filename, columns, title);
          break;
      }
    } catch (error) {
      console.error('Failed to prepare admin export:', error);
      toast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1">
          <Download className="w-4 h-4" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => void handleExport('csv')} className="gap-2">
          <FileText className="w-4 h-4" /> CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void handleExport('xlsx')} className="gap-2">
          <FileSpreadsheet className="w-4 h-4" /> Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void handleExport('pdf')} className="gap-2">
          <File className="w-4 h-4" /> PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void handleExport('docx')} className="gap-2">
          <FileText className="w-4 h-4" /> Document (.doc)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportDropdown;
