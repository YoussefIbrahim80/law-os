"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Plus,
  Clock,
  CheckCircle,
  AlertTriangle,
  Circle,
  Edit,
  Trash2,
  Send,
  MessageSquare,
  Timer,
  ChevronDown,
  ChevronUp,
  Square,
  CheckSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Comment {
  id: string;
  text: string;
  author: string;
  timestamp: string;
}

interface Subtask {
  id: string;
  text: string;
  completed: boolean;
}

interface TimeLog {
  id: string;
  hours: number;
  description: string;
  date: string;
}

interface Task {
  id: string;
  subject: string;
  assignee: string;
  status: string;
  priority: string;
  due_date: string;
  hours: number;
  case_file: string;
  task_type: string;
  notes: string;
  comments: Comment[];
  subtasks: Subtask[];
  timeLogs: TimeLog[];
}

const initialTasks: Task[] = [
  {
    id: "1",
    subject: "Prepare defense memo for Case 2024/001",
    assignee: "Fatima Al Hashimi",
    status: "in_progress",
    priority: "high",
    due_date: "2024-06-20",
    hours: 4,
    case_file: "2024/001",
    task_type: "document_prep",
    notes: "Focus on precedent cases from 2022",
    comments: [
      {
        id: "c1",
        text: "Started drafting the memo. Need input on section 3.",
        author: "Fatima Al Hashimi",
        timestamp: "2024-06-14 09:00",
      },
    ],
    subtasks: [
      { id: "s1", text: "Research precedent cases", completed: true },
      { id: "s2", text: "Draft initial memo", completed: true },
      { id: "s3", text: "Review with senior partner", completed: false },
    ],
    timeLogs: [
      {
        id: "tl1",
        hours: 2,
        description: "Research phase",
        date: "2024-06-12",
      },
      {
        id: "tl2",
        hours: 2,
        description: "Drafting",
        date: "2024-06-13",
      },
    ],
  },
  {
    id: "2",
    subject: "Attend expert session - Property valuation",
    assignee: "Omar Al Suwaidi",
    status: "pending",
    priority: "medium",
    due_date: "2024-06-18",
    hours: 0,
    case_file: "2024/003",
    task_type: "court_attendance",
    notes: "",
    comments: [],
    subtasks: [],
    timeLogs: [],
  },
  {
    id: "3",
    subject: "File appeal documents",
    assignee: "Fatima Al Hashimi",
    status: "overdue",
    priority: "urgent",
    due_date: "2024-06-10",
    hours: 2,
    case_file: "2024/005",
    task_type: "filing",
    notes: "Deadline was extended once already",
    comments: [
      {
        id: "c2",
        text: "This is now overdue. Please prioritize.",
        author: "Omar Al Suwaidi",
        timestamp: "2024-06-11 08:00",
      },
    ],
    subtasks: [
      { id: "s4", text: "Finalize appeal brief", completed: true },
      { id: "s5", text: "Get client signature", completed: false },
      { id: "s6", text: "Submit to court clerk", completed: false },
    ],
    timeLogs: [
      {
        id: "tl3",
        hours: 2,
        description: "Appeal brief drafting",
        date: "2024-06-09",
      },
    ],
  },
  {
    id: "4",
    subject: "Client meeting - Update on case progress",
    assignee: "Omar Al Suwaidi",
    status: "completed",
    priority: "low",
    due_date: "2024-06-12",
    hours: 1.5,
    case_file: "2024/002",
    task_type: "client_meeting",
    notes: "",
    comments: [],
    subtasks: [],
    timeLogs: [
      {
        id: "tl4",
        hours: 1.5,
        description: "Client meeting",
        date: "2024-06-12",
      },
    ],
  },
  {
    id: "5",
    subject: "Research UAE commercial law precedents",
    assignee: "Fatima Al Hashimi",
    status: "pending",
    priority: "medium",
    due_date: "2024-06-25",
    hours: 0,
    case_file: "2024/003",
    task_type: "research",
    notes: "",
    comments: [],
    subtasks: [],
    timeLogs: [],
  },
];

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Circle className="w-4 h-4 text-gray-400" />,
  in_progress: <Clock className="w-4 h-4 text-blue-500" />,
  completed: <CheckCircle className="w-4 h-4 text-green-500" />,
  overdue: <AlertTriangle className="w-4 h-4 text-red-500" />,
};

const priorityColors: Record<string, string> = {
  low: "bg-gray-100 text-gray-600",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

const emptyTask: Task = {
  id: "",
  subject: "",
  assignee: "",
  status: "pending",
  priority: "medium",
  due_date: "",
  hours: 0,
  case_file: "",
  task_type: "",
  notes: "",
  comments: [],
  subtasks: [],
  timeLogs: [],
};

export default function TasksPage() {
  const t = useTranslations("tasks");
  const tCommon = useTranslations("common");
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [deleteTask, setDeleteTask] = useState<Task | null>(null);
  const [filter, setFilter] = useState("all");
  const [formData, setFormData] = useState<Task>(emptyTask);
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [newSubtask, setNewSubtask] = useState<Record<string, string>>({});
  const [logTimeTask, setLogTimeTask] = useState<Task | null>(null);
  const [logHours, setLogHours] = useState("");
  const [logDescription, setLogDescription] = useState("");

  const filtered =
    filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  const handleAdd = () => {
    setTasks((prev) => [
      ...prev,
      { ...formData, id: Date.now().toString() },
    ]);
    setFormData(emptyTask);
    setDialogOpen(false);
  };

  const handleStatusChange = (taskId: string, newStatus: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
  };

  const handlePriorityChange = (taskId: string, newPriority: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, priority: newPriority } : t
      )
    );
  };

  const handleEditSave = () => {
    if (!editTask) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === editTask.id ? editTask : t))
    );
    setEditTask(null);
  };

  const handleDelete = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setDeleteTask(null);
  };

  const handleAddComment = (taskId: string) => {
    const text = newComment[taskId]?.trim();
    if (!text) return;
    const comment: Comment = {
      id: Date.now().toString(),
      text,
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, comments: [...t.comments, comment] }
          : t
      )
    );
    setNewComment((prev) => ({ ...prev, [taskId]: "" }));
  };

  const handleAddSubtask = (taskId: string) => {
    const text = newSubtask[taskId]?.trim();
    if (!text) return;
    const subtask: Subtask = {
      id: Date.now().toString(),
      text,
      completed: false,
    };
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: [...t.subtasks, subtask] }
          : t
      )
    );
    setNewSubtask((prev) => ({ ...prev, [taskId]: "" }));
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((s) =>
                s.id === subtaskId
                  ? { ...s, completed: !s.completed }
                  : s
              ),
            }
          : t
      )
    );
  };

  const handleLogTime = () => {
    if (!logTimeTask || !logHours) return;
    const hours = parseFloat(logHours);
    if (isNaN(hours) || hours <= 0) return;
    const timeLog: TimeLog = {
      id: Date.now().toString(),
      hours,
      description: logDescription || "Time logged",
      date: new Date().toISOString().split("T")[0],
    };
    setTasks((prev) =>
      prev.map((t) =>
        t.id === logTimeTask.id
          ? {
              ...t,
              hours: t.hours + hours,
              timeLogs: [...t.timeLogs, timeLog],
            }
          : t
      )
    );
    setLogTimeTask(null);
    setLogHours("");
    setLogDescription("");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> {t("newTask")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("newTask")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t("taskSubject")}</Label>
                <Input
                  value={formData.subject}
                  onChange={(e) =>
                    setFormData({ ...formData, subject: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>{t("assignee")}</Label>
                <Select
                  value={formData.assignee}
                  onValueChange={(v) =>
                    setFormData({ ...formData, assignee: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fatima Al Hashimi">
                      Fatima Al Hashimi
                    </SelectItem>
                    <SelectItem value="Omar Al Suwaidi">
                      Omar Al Suwaidi
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("dueDate")}</Label>
                  <Input
                    type="date"
                    value={formData.due_date}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        due_date: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("taskType")}</Label>
                  <Select
                    value={formData.task_type}
                    onValueChange={(v) =>
                      setFormData({ ...formData, task_type: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="court_attendance">
                        Court Attendance
                      </SelectItem>
                      <SelectItem value="document_prep">
                        Document Preparation
                      </SelectItem>
                      <SelectItem value="research">
                        Legal Research
                      </SelectItem>
                      <SelectItem value="client_meeting">
                        Client Meeting
                      </SelectItem>
                      <SelectItem value="filing">Court Filing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(v) =>
                    setFormData({ ...formData, priority: v ?? "medium" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                />
              </div>
              <Button
                className="w-full bg-[#000000] hover:bg-[#111111]"
                onClick={handleAdd}
              >
                {tCommon("save")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="all" onValueChange={setFilter}>
        <TabsList>
          <TabsTrigger value="all">
            {tCommon("all")} ({tasks.length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            {t("pending")} (
            {tasks.filter((t) => t.status === "pending").length})
          </TabsTrigger>
          <TabsTrigger value="in_progress">
            {t("inProgress")} (
            {tasks.filter((t) => t.status === "in_progress").length})
          </TabsTrigger>
          <TabsTrigger value="overdue">
            {t("overdue")} (
            {tasks.filter((t) => t.status === "overdue").length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            {t("completed")} (
            {tasks.filter((t) => t.status === "completed").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={filter} className="mt-6">
          <div className="space-y-3">
            {filtered.map((task) => {
              const isExpanded = expandedTask === task.id;
              const completedSubtasks = task.subtasks.filter(
                (s) => s.completed
              ).length;
              return (
                <Card key={task.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() =>
                          handleStatusChange(
                            task.id,
                            task.status === "completed"
                              ? "pending"
                              : "completed"
                          )
                        }
                        className="mt-0.5"
                      >
                        {statusIcons[task.status]}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`font-medium text-sm ${
                              task.status === "completed"
                                ? "line-through text-gray-400"
                                : ""
                            }`}
                          >
                            {task.subject}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Select
                              value={task.priority}
                              onValueChange={(v) =>
                                handlePriorityChange(task.id, v ?? "")
                              }
                            >
                              <SelectTrigger className="h-6 w-20 text-[10px] border-0 p-0 px-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                    priorityColors[task.priority] || ""
                                  }`}
                                >
                                  {task.priority.toUpperCase()}
                                </span>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">
                                  Medium
                                </SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="urgent">
                                  Urgent
                                </SelectItem>
                              </SelectContent>
                            </Select>
                            <Select
                              value={task.status}
                              onValueChange={(v) =>
                                handleStatusChange(task.id, v ?? "")
                              }
                            >
                              <SelectTrigger className="h-7 w-28 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">
                                  Pending
                                </SelectItem>
                                <SelectItem value="in_progress">
                                  In Progress
                                </SelectItem>
                                <SelectItem value="completed">
                                  Completed
                                </SelectItem>
                                <SelectItem value="overdue">
                                  Overdue
                                </SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                setLogTimeTask(task)
                              }
                            >
                              <Timer className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                setEditTask({ ...task })
                              }
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-500"
                              onClick={() => setDeleteTask(task)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                          <span>Case: {task.case_file}</span>
                          <span>Assignee: {task.assignee}</span>
                          <span>Due: {task.due_date}</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {task.hours}h logged
                          </span>
                          {task.subtasks.length > 0 && (
                            <span>
                              Subtasks: {completedSubtasks}/
                              {task.subtasks.length}
                            </span>
                          )}
                        </div>
                        {task.notes && (
                          <p className="text-xs text-gray-500 mt-1 italic">
                            {task.notes}
                          </p>
                        )}
                        <button
                          onClick={() =>
                            setExpandedTask(
                              isExpanded ? null : task.id
                            )
                          }
                          className="flex items-center gap-1 mt-2 text-xs text-gray-400 hover:text-gray-600"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                          {isExpanded ? "Collapse" : "Expand"} details
                          {task.comments.length > 0 &&
                            ` · ${task.comments.length} comment${task.comments.length > 1 ? "s" : ""}`}
                        </button>

                        {isExpanded && (
                          <div className="mt-4 space-y-4 border-t pt-4">
                            {/* Subtasks */}
                            <div className="space-y-2">
                              <h4 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                                <CheckSquare className="w-3.5 h-3.5" />
                                Subtasks
                                {task.subtasks.length > 0 && (
                                  <span className="text-gray-400 font-normal">
                                    ({completedSubtasks}/
                                    {task.subtasks.length})
                                  </span>
                                )}
                              </h4>
                              {task.subtasks.length > 0 && (
                                <div className="w-full bg-gray-100 rounded-full h-1.5 mb-2">
                                  <div
                                    className="bg-[#000000] h-1.5 rounded-full transition-all"
                                    style={{
                                      width: `${task.subtasks.length > 0 ? (completedSubtasks / task.subtasks.length) * 100 : 0}%`,
                                    }}
                                  />
                                </div>
                              )}
                              <div className="space-y-1">
                                {task.subtasks.map((subtask) => (
                                  <button
                                    key={subtask.id}
                                    onClick={() =>
                                      handleToggleSubtask(
                                        task.id,
                                        subtask.id
                                      )
                                    }
                                    className="flex items-center gap-2 w-full text-left text-sm py-1 hover:bg-gray-50 rounded px-1"
                                  >
                                    {subtask.completed ? (
                                      <CheckSquare className="w-4 h-4 text-[#000000] shrink-0" />
                                    ) : (
                                      <Square className="w-4 h-4 text-gray-300 shrink-0" />
                                    )}
                                    <span
                                      className={
                                        subtask.completed
                                          ? "line-through text-gray-400"
                                          : ""
                                      }
                                    >
                                      {subtask.text}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  placeholder="Add subtask..."
                                  className="h-8 text-xs"
                                  value={newSubtask[task.id] || ""}
                                  onChange={(e) =>
                                    setNewSubtask((prev) => ({
                                      ...prev,
                                      [task.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (
                                      e.key === "Enter" &&
                                      !e.shiftKey
                                    ) {
                                      e.preventDefault();
                                      handleAddSubtask(task.id);
                                    }
                                  }}
                                />
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs"
                                  onClick={() =>
                                    handleAddSubtask(task.id)
                                  }
                                >
                                  Add
                                </Button>
                              </div>
                            </div>

                            {/* Time Logs */}
                            {task.timeLogs.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                                  <Timer className="w-3.5 h-3.5" />
                                  Time Logs ({task.hours}h total)
                                </h4>
                                <div className="space-y-1">
                                  {task.timeLogs.map((log) => (
                                    <div
                                      key={log.id}
                                      className="flex items-center justify-between text-xs bg-gray-50 rounded px-2 py-1.5"
                                    >
                                      <span>{log.description}</span>
                                      <div className="flex items-center gap-2 text-gray-400">
                                        <span>{log.hours}h</span>
                                        <span>{log.date}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Comments */}
                            <div className="space-y-2">
                              <h4 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                                <MessageSquare className="w-3.5 h-3.5" />
                                Comments ({task.comments.length})
                              </h4>
                              <div className="space-y-2">
                                {task.comments.length === 0 && (
                                  <p className="text-xs text-gray-400">
                                    No comments yet.
                                  </p>
                                )}
                                {task.comments.map((comment) => (
                                  <div
                                    key={comment.id}
                                    className="bg-gray-50 rounded-lg p-2.5 text-sm"
                                  >
                                    <p className="text-xs">
                                      {comment.text}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400">
                                      <span className="font-medium">
                                        {comment.author}
                                      </span>
                                      <span>·</span>
                                      <span>{comment.timestamp}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  placeholder="Write a comment..."
                                  className="h-8 text-xs"
                                  value={newComment[task.id] || ""}
                                  onChange={(e) =>
                                    setNewComment((prev) => ({
                                      ...prev,
                                      [task.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (
                                      e.key === "Enter" &&
                                      !e.shiftKey
                                    ) {
                                      e.preventDefault();
                                      handleAddComment(task.id);
                                    }
                                  }}
                                />
                                <Button
                                  size="icon"
                                  className="h-8 w-8 bg-[#000000] hover:bg-[#111111] shrink-0"
                                  onClick={() =>
                                    handleAddComment(task.id)
                                  }
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {filtered.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                No tasks in this category
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Log Time Dialog */}
      <Dialog
        open={!!logTimeTask}
        onOpenChange={(open) => {
          if (!open) {
            setLogTimeTask(null);
            setLogHours("");
            setLogDescription("");
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Log Time</DialogTitle>
          </DialogHeader>
          {logTimeTask && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                {logTimeTask.subject}
              </p>
              <p className="text-xs text-gray-400">
                Current total: {logTimeTask.hours}h logged
              </p>
              <div className="space-y-2">
                <Label>Hours</Label>
                <Input
                  type="number"
                  step="0.25"
                  min="0.25"
                  placeholder="e.g. 1.5"
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  placeholder="What did you work on?"
                  value={logDescription}
                  onChange={(e) => setLogDescription(e.target.value)}
                />
              </div>
              <div className="flex gap-3">
                <Button
                  className="flex-1 bg-[#000000] hover:bg-[#111111]"
                  onClick={handleLogTime}
                >
                  Log Time
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setLogTimeTask(null);
                    setLogHours("");
                    setLogDescription("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Task Dialog */}
      <Dialog
        open={!!editTask}
        onOpenChange={(open) => !open && setEditTask(null)}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>
          {editTask && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t("taskSubject")}</Label>
                <Input
                  value={editTask.subject}
                  onChange={(e) =>
                    setEditTask({
                      ...editTask,
                      subject: e.target.value,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("assignee")}</Label>
                  <Select
                    value={editTask.assignee}
                    onValueChange={(v) =>
                      setEditTask({
                        ...editTask,
                        assignee: v ?? "",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Fatima Al Hashimi">
                        Fatima Al Hashimi
                      </SelectItem>
                      <SelectItem value="Omar Al Suwaidi">
                        Omar Al Suwaidi
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("dueDate")}</Label>
                  <Input
                    type="date"
                    value={editTask.due_date}
                    onChange={(e) =>
                      setEditTask({
                        ...editTask,
                        due_date: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select
                    value={editTask.priority}
                    onValueChange={(v) =>
                      setEditTask({
                        ...editTask,
                        priority: v ?? "medium",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("taskType")}</Label>
                  <Select
                    value={editTask.task_type}
                    onValueChange={(v) =>
                      setEditTask({
                        ...editTask,
                        task_type: v ?? "",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="court_attendance">
                        Court Attendance
                      </SelectItem>
                      <SelectItem value="document_prep">
                        Document Preparation
                      </SelectItem>
                      <SelectItem value="research">
                        Legal Research
                      </SelectItem>
                      <SelectItem value="client_meeting">
                        Client Meeting
                      </SelectItem>
                      <SelectItem value="filing">Court Filing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={editTask.notes}
                  onChange={(e) =>
                    setEditTask({
                      ...editTask,
                      notes: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex gap-3">
                <Button
                  className="flex-1 bg-[#000000] hover:bg-[#111111]"
                  onClick={handleEditSave}
                >
                  {tCommon("save")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditTask(null)}
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={!!deleteTask}
        onOpenChange={(open) => !open && setDeleteTask(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this task? This action cannot
            be undone.
          </p>
          <div className="flex gap-3 mt-4">
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => deleteTask && handleDelete(deleteTask.id)}
            >
              Delete
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setDeleteTask(null)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
