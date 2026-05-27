"use client";

import { useState, useMemo } from "react";
import {
  Upload,
  Download,
  Trash2,
  FileText,
  Image,
  File,
  FolderOpen,
  Folder,
  ChevronRight,
  ChevronDown,
  Search,
  Grid3X3,
  List,
  Plus,
  MoreVertical,
  ArrowLeft,
  X,
  HardDrive,
  FolderPlus,
  Share2,
  Link,
  Pencil,
  FileSpreadsheet,
  Clock,
  User,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";

interface FileItem {
  id: string;
  name: string;
  type: "file";
  fileType: "pdf" | "docx" | "xlsx" | "jpg" | "png";
  size: string;
  uploadedBy: string;
  modifiedDate: string;
  caseLink?: string;
  tags: string[];
}

interface FolderItem {
  id: string;
  name: string;
  type: "folder";
  children: (FileItem | FolderItem)[];
}

type ExplorerItem = FileItem | FolderItem;

const initialFileTree: FolderItem[] = [
  {
    id: "case-files",
    name: "Case Files",
    type: "folder",
    children: [
      {
        id: "c-2026-0847",
        name: "C-2026-0847 — Al Rashid Group",
        type: "folder",
        children: [
          {
            id: "pleadings",
            name: "Pleadings",
            type: "folder",
            children: [
              {
                id: "f1",
                name: "صحيفة الدعوى - شركة الرشيد.pdf",
                type: "file",
                fileType: "pdf",
                size: "1.2 MB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-18",
                caseLink: "C-2026-0847",
                tags: ["Pleading", "Arabic"],
              },
              {
                id: "f2",
                name: "Defense Statement.docx",
                type: "file",
                fileType: "docx",
                size: "890 KB",
                uploadedBy: "Omar Al Suwaidi",
                modifiedDate: "2026-05-15",
                caseLink: "C-2026-0847",
                tags: ["Defense"],
              },
              {
                id: "f3",
                name: "مذكرة الرد على الدفاع.pdf",
                type: "file",
                fileType: "pdf",
                size: "650 KB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-20",
                caseLink: "C-2026-0847",
                tags: ["Reply"],
              },
            ],
          },
          {
            id: "evidence",
            name: "Evidence",
            type: "folder",
            children: [
              {
                id: "f4",
                name: "Property Valuation Report.pdf",
                type: "file",
                fileType: "pdf",
                size: "3.5 MB",
                uploadedBy: "Omar Al Suwaidi",
                modifiedDate: "2026-05-10",
                caseLink: "C-2026-0847",
                tags: ["Expert", "Valuation"],
              },
              {
                id: "f5",
                name: "صور العقار - دبي مارينا.jpg",
                type: "file",
                fileType: "jpg",
                size: "4.2 MB",
                uploadedBy: "Ahmed Al Mansouri",
                modifiedDate: "2026-05-08",
                caseLink: "C-2026-0847",
                tags: ["Photo", "Evidence"],
              },
            ],
          },
          {
            id: "correspondence",
            name: "Correspondence",
            type: "folder",
            children: [
              {
                id: "f6",
                name: "Letter to Opposing Counsel.docx",
                type: "file",
                fileType: "docx",
                size: "245 KB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-19",
                tags: ["Letter"],
              },
              {
                id: "f7",
                name: "إنذار قانوني - شركة الرشيد.pdf",
                type: "file",
                fileType: "pdf",
                size: "320 KB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-12",
                tags: ["Notice"],
              },
              {
                id: "f8",
                name: "Client Update Email.docx",
                type: "file",
                fileType: "docx",
                size: "180 KB",
                uploadedBy: "Omar Al Suwaidi",
                modifiedDate: "2026-05-17",
                tags: ["Email"],
              },
              {
                id: "f9",
                name: "Court Notification Response.pdf",
                type: "file",
                fileType: "pdf",
                size: "290 KB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-21",
                tags: ["Court"],
              },
            ],
          },
        ],
      },
      {
        id: "c-2026-0843",
        name: "C-2026-0843 — Emirates Trading",
        type: "folder",
        children: [
          {
            id: "contracts",
            name: "Contracts",
            type: "folder",
            children: [
              {
                id: "f10",
                name: "عقد بيع - شركة الإمارات.pdf",
                type: "file",
                fileType: "pdf",
                size: "1.8 MB",
                uploadedBy: "Ahmed Al Mansouri",
                modifiedDate: "2026-04-28",
                caseLink: "C-2026-0843",
                tags: ["Contract", "Sale"],
              },
              {
                id: "f11",
                name: "Amendment Agreement.docx",
                type: "file",
                fileType: "docx",
                size: "420 KB",
                uploadedBy: "Omar Al Suwaidi",
                modifiedDate: "2026-05-05",
                caseLink: "C-2026-0843",
                tags: ["Amendment"],
              },
            ],
          },
          {
            id: "court-orders",
            name: "Court Orders",
            type: "folder",
            children: [
              {
                id: "f12",
                name: "أمر المحكمة - تجميد الأصول.pdf",
                type: "file",
                fileType: "pdf",
                size: "560 KB",
                uploadedBy: "Fatima Al Hashimi",
                modifiedDate: "2026-05-14",
                caseLink: "C-2026-0843",
                tags: ["Court Order", "Freezing"],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "templates",
    name: "Templates",
    type: "folder",
    children: [
      {
        id: "f13",
        name: "Power of Attorney Template.docx",
        type: "file",
        fileType: "docx",
        size: "340 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-03-10",
        tags: ["Template", "POA"],
      },
      {
        id: "f14",
        name: "نموذج عقد خدمات.docx",
        type: "file",
        fileType: "docx",
        size: "280 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-03-10",
        tags: ["Template", "Contract"],
      },
      {
        id: "f15",
        name: "NDA Template.docx",
        type: "file",
        fileType: "docx",
        size: "210 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-03-10",
        tags: ["Template", "NDA"],
      },
      {
        id: "f16",
        name: "Legal Memo Template.docx",
        type: "file",
        fileType: "docx",
        size: "190 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-02-20",
        tags: ["Template", "Memo"],
      },
      {
        id: "f17",
        name: "Formal Letter Template.docx",
        type: "file",
        fileType: "docx",
        size: "150 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-02-20",
        tags: ["Template", "Letter"],
      },
    ],
  },
  {
    id: "client-documents",
    name: "Client Documents",
    type: "folder",
    children: [
      {
        id: "ahmed-docs",
        name: "Ahmed Al Mansouri",
        type: "folder",
        children: [
          {
            id: "f18",
            name: "جواز السفر - أحمد المنصوري.jpg",
            type: "file",
            fileType: "jpg",
            size: "1.1 MB",
            uploadedBy: "Ahmed Al Mansouri",
            modifiedDate: "2026-01-15",
            tags: ["ID", "Passport"],
          },
          {
            id: "f19",
            name: "Emirates ID Copy.jpg",
            type: "file",
            fileType: "jpg",
            size: "890 KB",
            uploadedBy: "Ahmed Al Mansouri",
            modifiedDate: "2026-01-15",
            tags: ["ID"],
          },
        ],
      },
      {
        id: "fatima-docs",
        name: "Fatima Al Hashimi",
        type: "folder",
        children: [
          {
            id: "f20",
            name: "Power of Attorney - Ahmed.docx",
            type: "file",
            fileType: "docx",
            size: "380 KB",
            uploadedBy: "Fatima Al Hashimi",
            modifiedDate: "2026-02-10",
            tags: ["POA"],
          },
          {
            id: "f21",
            name: "محضر اجتماع 15-05-2026.pdf",
            type: "file",
            fileType: "pdf",
            size: "420 KB",
            uploadedBy: "Fatima Al Hashimi",
            modifiedDate: "2026-05-15",
            tags: ["Meeting", "Minutes"],
          },
          {
            id: "f22",
            name: "Fee Agreement Signed.pdf",
            type: "file",
            fileType: "pdf",
            size: "290 KB",
            uploadedBy: "Fatima Al Hashimi",
            modifiedDate: "2026-02-10",
            tags: ["Agreement", "Fees"],
          },
        ],
      },
    ],
  },
  {
    id: "court-filings",
    name: "Court Filings",
    type: "folder",
    children: [
      {
        id: "f23",
        name: "Filing Receipt - Case 0847.pdf",
        type: "file",
        fileType: "pdf",
        size: "180 KB",
        uploadedBy: "Omar Al Suwaidi",
        modifiedDate: "2026-05-20",
        tags: ["Receipt", "Court"],
      },
      {
        id: "f24",
        name: "إيصال التسجيل - القضية 0843.pdf",
        type: "file",
        fileType: "pdf",
        size: "175 KB",
        uploadedBy: "Omar Al Suwaidi",
        modifiedDate: "2026-05-14",
        tags: ["Receipt", "Court"],
      },
      {
        id: "f25",
        name: "Hearing Schedule May 2026.xlsx",
        type: "file",
        fileType: "xlsx",
        size: "95 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-05-01",
        tags: ["Schedule"],
      },
      {
        id: "f26",
        name: "Court Fee Payment Proof.pdf",
        type: "file",
        fileType: "pdf",
        size: "220 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-05-18",
        tags: ["Payment", "Court"],
      },
    ],
  },
  {
    id: "internal",
    name: "Internal",
    type: "folder",
    children: [
      {
        id: "f27",
        name: "Employee Handbook 2026.pdf",
        type: "file",
        fileType: "pdf",
        size: "2.8 MB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-01-05",
        tags: ["HR", "Policy"],
      },
      {
        id: "f28",
        name: "سياسة الخصوصية.pdf",
        type: "file",
        fileType: "pdf",
        size: "450 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-01-05",
        tags: ["Policy", "Privacy"],
      },
      {
        id: "f29",
        name: "Training Schedule Q2.xlsx",
        type: "file",
        fileType: "xlsx",
        size: "120 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-04-01",
        tags: ["Training"],
      },
      {
        id: "f30",
        name: "Office Procedures Manual.docx",
        type: "file",
        fileType: "docx",
        size: "1.5 MB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-02-15",
        tags: ["Procedures"],
      },
      {
        id: "f31",
        name: "IT Security Guidelines.pdf",
        type: "file",
        fileType: "pdf",
        size: "680 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-03-20",
        tags: ["IT", "Security"],
      },
      {
        id: "f32",
        name: "Leave Policy Update.docx",
        type: "file",
        fileType: "docx",
        size: "210 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2026-04-15",
        tags: ["HR", "Leave"],
      },
    ],
  },
  {
    id: "archive",
    name: "Archive",
    type: "folder",
    children: [
      {
        id: "archive-2025",
        name: "2025 Cases",
        type: "folder",
        children: [
          {
            id: "f33",
            name: "Case Summary 2025.pdf",
            type: "file",
            fileType: "pdf",
            size: "1.9 MB",
            uploadedBy: "Fatima Al Hashimi",
            modifiedDate: "2025-12-30",
            tags: ["Archive", "Summary"],
          },
        ],
      },
      {
        id: "archive-2024",
        name: "2024 Cases",
        type: "folder",
        children: [
          {
            id: "f34",
            name: "Annual Report 2024.pdf",
            type: "file",
            fileType: "pdf",
            size: "3.2 MB",
            uploadedBy: "Noor Admin",
            modifiedDate: "2025-01-10",
            tags: ["Archive", "Report"],
          },
        ],
      },
      {
        id: "f35",
        name: "ملخص القضايا المغلقة.xlsx",
        type: "file",
        fileType: "xlsx",
        size: "540 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2025-12-31",
        tags: ["Archive", "Closed"],
      },
      {
        id: "f36",
        name: "Legacy Client List.xlsx",
        type: "file",
        fileType: "xlsx",
        size: "320 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2025-11-15",
        tags: ["Archive", "Clients"],
      },
      {
        id: "f37",
        name: "Old Templates Backup.docx",
        type: "file",
        fileType: "docx",
        size: "780 KB",
        uploadedBy: "Noor Admin",
        modifiedDate: "2025-10-01",
        tags: ["Archive", "Backup"],
      },
    ],
  },
];

function countItems(items: ExplorerItem[]): { files: number; folders: number } {
  let files = 0;
  let folders = 0;
  for (const item of items) {
    if (item.type === "folder") {
      folders++;
      const sub = countItems(item.children);
      files += sub.files;
      folders += sub.folders;
    } else {
      files++;
    }
  }
  return { files, folders };
}

function getAllFiles(items: ExplorerItem[]): FileItem[] {
  const result: FileItem[] = [];
  for (const item of items) {
    if (item.type === "file") {
      result.push(item);
    } else {
      result.push(...getAllFiles(item.children));
    }
  }
  return result;
}

function findFolderByPath(
  tree: FolderItem[],
  path: string[]
): FolderItem | null {
  if (path.length === 0) return null;
  const current = tree.find((f) => f.id === path[0]);
  if (!current) return null;
  if (path.length === 1) return current;
  const childFolders = current.children.filter(
    (c): c is FolderItem => c.type === "folder"
  );
  return findFolderByPath(childFolders, path.slice(1));
}

function getFileTypeIcon(fileType: string, size: "sm" | "lg" = "sm") {
  const cls = size === "lg" ? "w-8 h-8" : "w-5 h-5";
  switch (fileType) {
    case "pdf":
      return <FileText className={`${cls} text-red-500`} />;
    case "docx":
      return <FileText className={`${cls} text-blue-500`} />;
    case "xlsx":
      return <FileSpreadsheet className={`${cls} text-green-600`} />;
    case "jpg":
    case "png":
      return <Image className={`${cls} text-purple-500`} />;
    default:
      return <File className={`${cls} text-gray-500`} />;
  }
}

function searchItems(
  items: ExplorerItem[],
  query: string
): ExplorerItem[] {
  const results: ExplorerItem[] = [];
  const lq = query.toLowerCase();
  for (const item of items) {
    if (item.name.toLowerCase().includes(lq)) {
      results.push(item);
    }
    if (item.type === "folder") {
      results.push(...searchItems(item.children, query));
    }
  }
  return results;
}

export default function DocumentsPage() {
  const [fileTree, setFileTree] = useState<FolderItem[]>(initialFileTree);
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [selectedItem, setSelectedItem] = useState<ExplorerItem | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set(["case-files"])
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  const [newFolderDialogOpen, setNewFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [uploadType, setUploadType] = useState("pdf");
  const [uploadSize, setUploadSize] = useState("1.0 MB");
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ExplorerItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExplorerItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const stats = useMemo(() => {
    const counts = countItems(fileTree);
    return { ...counts, storage: "2.4 GB", total: "50 GB", lastUpload: "May 22, 2026" };
  }, [fileTree]);

  const currentFolder = useMemo(() => {
    if (currentPath.length === 0) return null;
    return findFolderByPath(fileTree, currentPath);
  }, [fileTree, currentPath]);

  const currentItems = useMemo((): ExplorerItem[] => {
    if (searchQuery.trim()) {
      const source = currentFolder ? currentFolder.children : fileTree;
      return searchItems(source, searchQuery);
    }
    if (currentPath.length === 0) {
      return fileTree;
    }
    return currentFolder?.children ?? [];
  }, [fileTree, currentPath, currentFolder, searchQuery]);

  const filteredAndSorted = useMemo(() => {
    let items = [...currentItems];

    if (filterType !== "all") {
      items = items.filter((item) => {
        if (item.type === "folder") return filterType === "folder";
        return item.fileType === filterType;
      });
    }

    items.sort((a, b) => {
      if (a.type === "folder" && b.type !== "folder") return -1;
      if (a.type !== "folder" && b.type === "folder") return 1;

      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "date":
          if (a.type === "file" && b.type === "file") {
            return b.modifiedDate.localeCompare(a.modifiedDate);
          }
          return 0;
        case "size":
          if (a.type === "file" && b.type === "file") {
            const parseSize = (s: string) => {
              const num = parseFloat(s);
              if (s.includes("MB")) return num * 1024;
              return num;
            };
            return parseSize(b.size) - parseSize(a.size);
          }
          return 0;
        case "type":
          if (a.type === "file" && b.type === "file") {
            return a.fileType.localeCompare(b.fileType);
          }
          return 0;
        default:
          return 0;
      }
    });

    return items;
  }, [currentItems, filterType, sortBy]);

  const breadcrumbPath = useMemo(() => {
    const parts: { id: string; name: string; pathTo: string[] }[] = [
      { id: "root", name: "Documents", pathTo: [] },
    ];
    let accumulated: string[] = [];
    let currentLevel: FolderItem[] = fileTree;
    for (const segment of currentPath) {
      accumulated = [...accumulated, segment];
      const folder = currentLevel.find((f) => f.id === segment);
      if (folder) {
        parts.push({ id: folder.id, name: folder.name, pathTo: [...accumulated] });
        currentLevel = folder.children.filter(
          (c): c is FolderItem => c.type === "folder"
        );
      }
    }
    return parts;
  }, [fileTree, currentPath]);

  const toggleExpand = (folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const navigateToFolder = (folderId: string, fromTree?: boolean) => {
    if (fromTree) {
      const path = findPathToFolder(fileTree, folderId);
      if (path) {
        setCurrentPath(path);
        for (let i = 0; i < path.length; i++) {
          setExpandedFolders((prev) => new Set([...prev, path[i]]));
        }
      }
    } else {
      setCurrentPath((prev) => [...prev, folderId]);
      setExpandedFolders((prev) => new Set([...prev, folderId]));
    }
    setSelectedItem(null);
    setDetailOpen(false);
    setSearchQuery("");
  };

  const navigateBack = () => {
    setCurrentPath((prev) => prev.slice(0, -1));
    setSelectedItem(null);
    setDetailOpen(false);
  };

  const handleItemClick = (item: ExplorerItem) => {
    if (item.type === "folder") {
      navigateToFolder(item.id);
    } else {
      setSelectedItem(item);
      setDetailOpen(true);
    }
  };

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    const newFolder: FolderItem = {
      id: `folder-${Date.now()}`,
      name: newFolderName.trim(),
      type: "folder",
      children: [],
    };
    setFileTree((prev) => addItemToPath(prev, currentPath, newFolder));
    setNewFolderName("");
    setNewFolderDialogOpen(false);
  };

  const handleUpload = () => {
    if (!uploadName.trim()) return;
    const newFile: FileItem = {
      id: `file-${Date.now()}`,
      name: uploadName.trim(),
      type: "file",
      fileType: uploadType as FileItem["fileType"],
      size: uploadSize,
      uploadedBy: "Ahmed Al Mansouri",
      modifiedDate: "2026-05-22",
      tags: [],
    };
    setFileTree((prev) => addItemToPath(prev, currentPath, newFile));
    setUploadName("");
    setUploadType("pdf");
    setUploadSize("1.0 MB");
    setUploadDialogOpen(false);
  };

  const handleRename = () => {
    if (!renameTarget || !renameValue.trim()) return;
    setFileTree((prev) =>
      renameItemInTree(prev, renameTarget.id, renameValue.trim())
    );
    setRenameDialogOpen(false);
    setRenameTarget(null);
    setRenameValue("");
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    setFileTree((prev) => removeItemFromTree(prev, deleteTarget.id));
    setDeleteDialogOpen(false);
    setDeleteTarget(null);
    if (selectedItem?.id === deleteTarget.id) {
      setSelectedItem(null);
      setDetailOpen(false);
    }
  };

  const handleDownload = (item: ExplorerItem) => {
    if (item.type === "file") {
      const blob = new Blob([`Demo content for: ${item.name}`], {
        type: "text/plain",
      });
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = item.name;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-4">
      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="rounded-md border">
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-black/5 flex items-center justify-center">
              <File className="w-4 h-4 text-black" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Files</p>
              <p className="text-lg font-semibold">{stats.files}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md border">
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-black/5 flex items-center justify-center">
              <Folder className="w-4 h-4 text-black" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Folders</p>
              <p className="text-lg font-semibold">{stats.folders}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md border">
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-black/5 flex items-center justify-center">
              <HardDrive className="w-4 h-4 text-black" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Storage</p>
              <p className="text-lg font-semibold">
                {stats.storage}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {stats.total}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md border">
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-black/5 flex items-center justify-center">
              <Clock className="w-4 h-4 text-black" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Last Upload</p>
              <p className="text-sm font-semibold">{stats.lastUpload}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Explorer */}
      <div className="flex gap-4 h-[calc(100vh-240px)] min-h-[500px]">
        {/* Left Panel - Folder Tree */}
        <Card className="rounded-md border w-64 shrink-0 hidden md:flex flex-col">
          <div className="p-3 border-b">
            <p className="text-sm font-semibold">Folders</p>
          </div>
          <ScrollArea className="flex-1 overflow-auto">
            <div className="p-2">
              <FolderTreeNode
                items={fileTree}
                expandedFolders={expandedFolders}
                toggleExpand={toggleExpand}
                onNavigate={(id) => navigateToFolder(id, true)}
                currentPath={currentPath}
                depth={0}
              />
            </div>
          </ScrollArea>
        </Card>

        {/* Right Panel - Contents */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Toolbar */}
          <Card className="rounded-md border mb-3">
            <CardContent className="p-3">
              <div className="flex flex-col gap-3">
                {/* Breadcrumb + Actions */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {currentPath.length > 0 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={navigateBack}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                    )}
                    <div className="flex items-center gap-1 text-sm min-w-0 overflow-hidden">
                      {breadcrumbPath.map((crumb, idx) => (
                        <div key={crumb.id} className="flex items-center gap-1 shrink-0">
                          {idx > 0 && (
                            <ChevronRight className="w-3 h-3 text-muted-foreground" />
                          )}
                          <button
                            onClick={() => setCurrentPath(crumb.pathTo)}
                            className={`hover:underline truncate max-w-[140px] ${
                              idx === breadcrumbPath.length - 1
                                ? "font-semibold text-black"
                                : "text-muted-foreground"
                            }`}
                          >
                            {crumb.name}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-md"
                      onClick={() => setNewFolderDialogOpen(true)}
                    >
                      <FolderPlus className="w-4 h-4 me-1.5" />
                      New Folder
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 rounded-md bg-[#000000] hover:bg-[#111111]"
                      onClick={() => setUploadDialogOpen(true)}
                    >
                      <Upload className="w-4 h-4 me-1.5" />
                      Upload
                    </Button>
                  </div>
                </div>

                {/* Search + Filters + View Toggle */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search files and folders..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 h-8 rounded-md"
                    />
                  </div>
                  <Select
                    value={filterType}
                    onValueChange={(v) => setFilterType(v ?? "all")}
                  >
                    <SelectTrigger className="w-[120px] h-8 rounded-md">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="folder">Folders</SelectItem>
                      <SelectItem value="pdf">PDF</SelectItem>
                      <SelectItem value="docx">DOCX</SelectItem>
                      <SelectItem value="xlsx">XLSX</SelectItem>
                      <SelectItem value="jpg">Images</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={sortBy}
                    onValueChange={(v) => setSortBy(v ?? "name")}
                  >
                    <SelectTrigger className="w-[120px] h-8 rounded-md">
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Name</SelectItem>
                      <SelectItem value="date">Date</SelectItem>
                      <SelectItem value="size">Size</SelectItem>
                      <SelectItem value="type">Type</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center border rounded-md">
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 rounded-none rounded-l-md ${
                        viewMode === "grid" ? "bg-black/5" : ""
                      }`}
                      onClick={() => setViewMode("grid")}
                    >
                      <Grid3X3 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 rounded-none rounded-r-md ${
                        viewMode === "list" ? "bg-black/5" : ""
                      }`}
                      onClick={() => setViewMode("list")}
                    >
                      <List className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Content Area */}
          <Card className="rounded-md border flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <CardContent className="p-4">
                {filteredAndSorted.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                    <FolderOpen className="w-12 h-12 mb-3 opacity-30" />
                    <p className="text-sm">This folder is empty</p>
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                    {filteredAndSorted.map((item) => (
                      <GridItem
                        key={item.id}
                        item={item}
                        onClick={() => handleItemClick(item)}
                        onRename={() => {
                          setRenameTarget(item);
                          setRenameValue(item.name);
                          setRenameDialogOpen(true);
                        }}
                        onDelete={() => {
                          setDeleteTarget(item);
                          setDeleteDialogOpen(true);
                        }}
                        onDownload={() => handleDownload(item)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left p-2.5 font-medium">Name</th>
                          <th className="text-left p-2.5 font-medium hidden sm:table-cell">
                            Type
                          </th>
                          <th className="text-left p-2.5 font-medium hidden md:table-cell">
                            Size
                          </th>
                          <th className="text-left p-2.5 font-medium hidden lg:table-cell">
                            Modified
                          </th>
                          <th className="text-left p-2.5 font-medium hidden lg:table-cell">
                            Uploaded By
                          </th>
                          <th className="w-10 p-2.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAndSorted.map((item) => (
                          <ListRow
                            key={item.id}
                            item={item}
                            onClick={() => handleItemClick(item)}
                            onRename={() => {
                              setRenameTarget(item);
                              setRenameValue(item.name);
                              setRenameDialogOpen(true);
                            }}
                            onDelete={() => {
                              setDeleteTarget(item);
                              setDeleteDialogOpen(true);
                            }}
                            onDownload={() => handleDownload(item)}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </ScrollArea>
          </Card>
        </div>

        {/* Detail Panel */}
        {detailOpen && selectedItem && selectedItem.type === "file" && (
          <Card className="rounded-md border w-72 shrink-0 hidden lg:flex flex-col overflow-hidden">
            <div className="p-3 border-b flex items-center justify-between">
              <p className="text-sm font-semibold truncate">Details</p>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => {
                  setDetailOpen(false);
                  setSelectedItem(null);
                }}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            <ScrollArea className="flex-1 overflow-auto">
              <div className="p-4 space-y-4">
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 rounded-md bg-muted/50 flex items-center justify-center mb-3">
                    {getFileTypeIcon(selectedItem.fileType, "lg")}
                  </div>
                  <p className="font-medium text-sm leading-tight break-all">
                    {selectedItem.name}
                  </p>
                  <Badge variant="outline" className="mt-2 text-[10px]">
                    {selectedItem.fileType.toUpperCase()}
                  </Badge>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Size:</span>
                    <span className="font-medium ml-auto">
                      {selectedItem.size}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Uploaded by:</span>
                    <span className="font-medium ml-auto text-right text-xs">
                      {selectedItem.uploadedBy}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">Modified:</span>
                    <span className="font-medium ml-auto">
                      {selectedItem.modifiedDate}
                    </span>
                  </div>
                  {selectedItem.caseLink && (
                    <div className="flex items-center gap-2">
                      <Link className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Case:</span>
                      <span className="font-medium ml-auto">
                        {selectedItem.caseLink}
                      </span>
                    </div>
                  )}
                </div>

                {selectedItem.tags.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Tag className="w-3 h-3" />
                      Tags
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedItem.tags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t space-y-2">
                  <p className="text-xs text-muted-foreground font-medium">
                    Preview
                  </p>
                  <div className="w-full h-32 rounded-md bg-muted/30 border border-dashed flex items-center justify-center">
                    <p className="text-xs text-muted-foreground">
                      Preview not available
                    </p>
                  </div>
                </div>

                <Button
                  className="w-full rounded-md bg-[#000000] hover:bg-[#111111]"
                  size="sm"
                  onClick={() => handleDownload(selectedItem)}
                >
                  <Download className="w-4 h-4 me-1.5" />
                  Download
                </Button>
              </div>
            </ScrollArea>
          </Card>
        )}
      </div>

      {/* New Folder Dialog */}
      <Dialog open={newFolderDialogOpen} onOpenChange={setNewFolderDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Folder Name</Label>
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Enter folder name"
                className="rounded-md"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateFolder();
                }}
              />
            </div>
            <div className="flex gap-3">
              <Button
                className="flex-1 rounded-md bg-[#000000] hover:bg-[#111111]"
                onClick={handleCreateFolder}
              >
                Create
              </Button>
              <Button
                variant="outline"
                className="rounded-md"
                onClick={() => setNewFolderDialogOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Upload File</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-muted-foreground/20 rounded-md p-6 text-center">
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">
                Drag & drop or click to browse
              </p>
            </div>
            <div className="space-y-2">
              <Label>File Name</Label>
              <Input
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="Enter file name"
                className="rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={uploadType}
                  onValueChange={(v) => setUploadType(v ?? "pdf")}
                >
                  <SelectTrigger className="rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pdf">PDF</SelectItem>
                    <SelectItem value="docx">DOCX</SelectItem>
                    <SelectItem value="xlsx">XLSX</SelectItem>
                    <SelectItem value="jpg">JPG</SelectItem>
                    <SelectItem value="png">PNG</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Size</Label>
                <Input
                  value={uploadSize}
                  onChange={(e) => setUploadSize(e.target.value)}
                  className="rounded-md"
                />
              </div>
            </div>
            <Button
              className="w-full rounded-md bg-[#000000] hover:bg-[#111111]"
              onClick={handleUpload}
            >
              Upload File
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>New Name</Label>
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="rounded-md"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRename();
                }}
              />
            </div>
            <div className="flex gap-3">
              <Button
                className="flex-1 rounded-md bg-[#000000] hover:bg-[#111111]"
                onClick={handleRename}
              >
                Rename
              </Button>
              <Button
                variant="outline"
                className="rounded-md"
                onClick={() => setRenameDialogOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.type === "folder" ? "Folder" : "File"}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete{" "}
            <strong>{deleteTarget?.name}</strong>?
            {deleteTarget?.type === "folder" &&
              " All contents will be permanently removed."}
          </p>
          <div className="flex gap-3 mt-2">
            <Button
              variant="destructive"
              className="flex-1 rounded-md"
              onClick={handleDelete}
            >
              Delete
            </Button>
            <Button
              variant="outline"
              className="flex-1 rounded-md"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FolderTreeNode({
  items,
  expandedFolders,
  toggleExpand,
  onNavigate,
  currentPath,
  depth,
}: {
  items: FolderItem[];
  expandedFolders: Set<string>;
  toggleExpand: (id: string) => void;
  onNavigate: (id: string) => void;
  currentPath: string[];
  depth: number;
}) {
  return (
    <div className="space-y-0.5">
      {items.map((folder) => {
        const isExpanded = expandedFolders.has(folder.id);
        const isActive = currentPath[currentPath.length - 1] === folder.id;
        const childFolders = folder.children.filter(
          (c): c is FolderItem => c.type === "folder"
        );
        const hasChildren = childFolders.length > 0;

        return (
          <div key={folder.id}>
            <button
              onClick={() => {
                onNavigate(folder.id);
                if (hasChildren && !isExpanded) toggleExpand(folder.id);
              }}
              className={`flex items-center gap-1.5 w-full text-left px-2 py-1.5 rounded-md text-sm hover:bg-muted/50 transition-colors ${
                isActive ? "bg-black/5 font-medium" : ""
              }`}
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
            >
              {hasChildren ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(folder.id);
                  }}
                  className="shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                </button>
              ) : (
                <span className="w-3.5" />
              )}
              {isExpanded ? (
                <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
              ) : (
                <Folder className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <span className="truncate text-xs">{folder.name}</span>
            </button>
            {isExpanded && hasChildren && (
              <FolderTreeNode
                items={childFolders}
                expandedFolders={expandedFolders}
                toggleExpand={toggleExpand}
                onNavigate={onNavigate}
                currentPath={currentPath}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function GridItem({
  item,
  onClick,
  onRename,
  onDelete,
  onDownload,
}: {
  item: ExplorerItem;
  onClick: () => void;
  onRename: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  return (
    <div
      className="group relative border rounded-md p-3 hover:bg-muted/30 transition-colors cursor-grab active:cursor-grabbing"
      onClick={onClick}
    >
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <ItemContextMenu
          item={item}
          onRename={onRename}
          onDelete={onDelete}
          onDownload={onDownload}
        />
      </div>
      <div className="flex flex-col items-center text-center gap-2">
        {item.type === "folder" ? (
          <Folder className="w-10 h-10 text-amber-500" />
        ) : (
          getFileTypeIcon(item.fileType, "lg")
        )}
        <p className="text-xs font-medium leading-tight truncate w-full">
          {item.name}
        </p>
        {item.type === "file" && (
          <p className="text-[10px] text-muted-foreground">{item.size}</p>
        )}
        {item.type === "folder" && (
          <p className="text-[10px] text-muted-foreground">
            {item.children.length} items
          </p>
        )}
      </div>
    </div>
  );
}

function ListRow({
  item,
  onClick,
  onRename,
  onDelete,
  onDownload,
}: {
  item: ExplorerItem;
  onClick: () => void;
  onRename: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  return (
    <tr
      className="border-b last:border-b-0 hover:bg-muted/30 transition-colors cursor-grab active:cursor-grabbing"
      onClick={onClick}
    >
      <td className="p-2.5">
        <div className="flex items-center gap-2">
          {item.type === "folder" ? (
            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
          ) : (
            getFileTypeIcon(item.fileType)
          )}
          <span className="font-medium text-sm truncate max-w-[200px]">
            {item.name}
          </span>
        </div>
      </td>
      <td className="p-2.5 hidden sm:table-cell">
        {item.type === "folder" ? (
          <Badge variant="outline" className="text-[10px]">
            Folder
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px]">
            {item.fileType.toUpperCase()}
          </Badge>
        )}
      </td>
      <td className="p-2.5 text-muted-foreground hidden md:table-cell">
        {item.type === "file" ? item.size : `${item.children.length} items`}
      </td>
      <td className="p-2.5 text-muted-foreground hidden lg:table-cell">
        {item.type === "file" ? item.modifiedDate : "—"}
      </td>
      <td className="p-2.5 text-muted-foreground hidden lg:table-cell">
        {item.type === "file" ? item.uploadedBy : "—"}
      </td>
      <td className="p-2.5">
        <ItemContextMenu
          item={item}
          onRename={onRename}
          onDelete={onDelete}
          onDownload={onDownload}
        />
      </td>
    </tr>
  );
}

function ItemContextMenu({
  item,
  onRename,
  onDelete,
  onDownload,
}: {
  item: ExplorerItem;
  onRename: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreVertical className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom">
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            onRename();
          }}
        >
          <Pencil className="w-4 h-4 me-2" />
          Rename
        </DropdownMenuItem>
        {item.type === "file" && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              onDownload();
            }}
          >
            <Download className="w-4 h-4 me-2" />
            Download
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <Share2 className="w-4 h-4 me-2" />
          Share
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <Link className="w-4 h-4 me-2" />
          Copy Link
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="w-4 h-4 me-2" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function findPathToFolder(
  tree: FolderItem[],
  targetId: string,
  currentPathArr: string[] = []
): string[] | null {
  for (const folder of tree) {
    const newPath = [...currentPathArr, folder.id];
    if (folder.id === targetId) return newPath;
    const childFolders = folder.children.filter(
      (c): c is FolderItem => c.type === "folder"
    );
    const found = findPathToFolder(childFolders, targetId, newPath);
    if (found) return found;
  }
  return null;
}

function addItemToPath(
  tree: FolderItem[],
  path: string[],
  newItem: ExplorerItem
): FolderItem[] {
  if (path.length === 0) {
    if (newItem.type === "folder") {
      return [...tree, newItem as FolderItem];
    }
    return tree;
  }

  return tree.map((folder) => {
    if (folder.id === path[0]) {
      if (path.length === 1) {
        return { ...folder, children: [...folder.children, newItem] };
      }
      const childFolders = folder.children.filter(
        (c): c is FolderItem => c.type === "folder"
      );
      const otherChildren = folder.children.filter((c) => c.type === "file");
      const updatedChildFolders = addItemToPath(
        childFolders,
        path.slice(1),
        newItem
      );
      return { ...folder, children: [...updatedChildFolders, ...otherChildren] };
    }
    return folder;
  });
}

function renameItemInTree(
  tree: FolderItem[],
  itemId: string,
  newName: string
): FolderItem[] {
  return tree.map((folder) => {
    if (folder.id === itemId) {
      return { ...folder, name: newName };
    }
    return {
      ...folder,
      children: folder.children.map((child) => {
        if (child.id === itemId) {
          return { ...child, name: newName };
        }
        if (child.type === "folder") {
          const updated = renameItemInTree([child], itemId, newName);
          return updated[0];
        }
        return child;
      }),
    };
  });
}

function removeItemFromTree(
  tree: FolderItem[],
  itemId: string
): FolderItem[] {
  return tree
    .filter((folder) => folder.id !== itemId)
    .map((folder) => ({
      ...folder,
      children: folder.children
        .filter((child) => child.id !== itemId)
        .map((child) => {
          if (child.type === "folder") {
            const updated = removeItemFromTree([child], itemId);
            return updated[0] ?? child;
          }
          return child;
        }),
    }));
}
