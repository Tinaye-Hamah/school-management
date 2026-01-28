import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Edit, Trash2, Loader2, Calendar, Clock, Wand2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Class {
  id: string;
  name: string;
  grade_level: string;
}

interface Subject {
  id: string;
  name: string;
  code: string | null;
}

interface TimetableEntry {
  id: string;
  class_id: string;
  subject: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string | null;
  classes?: { name: string; grade_level: string };
}

interface GenerationConfig {
  class_id: string;
  selected_subjects: string[];
  periods_per_day: number;
  period_duration: number;
  start_time: string;
  break_after_period: number;
  break_duration: number;
  days: number[];
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS = [1, 2, 3, 4, 5]; // Monday to Friday

export default function TeacherTimetable() {
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isGenerateDialogOpen, setIsGenerateDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [schoolName, setSchoolName] = useState("Your School");
  const [selectedDay, setSelectedDay] = useState<number>(1);

  const [formData, setFormData] = useState({
    class_id: "",
    subject: "",
    day_of_week: 1,
    start_time: "08:00",
    end_time: "08:45",
    room: "",
  });

  const [generateConfig, setGenerateConfig] = useState<GenerationConfig>({
    class_id: "",
    selected_subjects: [],
    periods_per_day: 7,
    period_duration: 40,
    start_time: "07:30",
    break_after_period: 3,
    break_duration: 30,
    days: WEEKDAYS,
  });

  const { toast } = useToast();
  const { user, schoolId } = useAuth();

  const fetchData = async () => {
    if (!user || !schoolId) return;
    setLoading(true);

    // Fetch school name
    const { data: school } = await supabase
      .from("schools")
      .select("name")
      .eq("id", schoolId)
      .single();

    if (school) setSchoolName(school.name);

    // Get teacher record
    const { data: teacherData } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (teacherData) {
      setTeacherId(teacherData.id);

      // Fetch classes via class_teachers
      const { data: classTeachersData } = await supabase
        .from("class_teachers")
        .select("class_id")
        .eq("teacher_id", teacherData.id);

      if (classTeachersData && classTeachersData.length > 0) {
        const classIds = classTeachersData.map(ct => ct.class_id);
        const { data: classesData } = await supabase
          .from("classes")
          .select("id, name, grade_level")
          .in("id", classIds);
        setClasses(classesData || []);
      } else {
        // Fallback to legacy teacher_id
        const { data: legacyClasses } = await supabase
          .from("classes")
          .select("id, name, grade_level")
          .eq("school_id", schoolId)
          .eq("teacher_id", user.id);
        setClasses(legacyClasses || []);
      }

      // Fetch teacher's assigned subjects
      const { data: teacherSubjectsData } = await supabase
        .from("teacher_subjects")
        .select("subject_id")
        .eq("teacher_id", teacherData.id);

      if (teacherSubjectsData && teacherSubjectsData.length > 0) {
        const subjectIds = teacherSubjectsData.map(ts => ts.subject_id);
        const { data: subjectsData } = await supabase
          .from("subjects")
          .select("id, name, code")
          .in("id", subjectIds);
        setSubjects(subjectsData || []);
      } else {
        // Fallback: fetch all school subjects
        const { data: allSubjects } = await supabase
          .from("subjects")
          .select("id, name, code")
          .eq("school_id", schoolId);
        setSubjects(allSubjects || []);
      }
    }

    // Fetch timetable entries
    const { data: timetableData } = await supabase
      .from("timetable")
      .select("*, classes(name, grade_level)")
      .eq("teacher_id", teacherData.id)
      .order("day_of_week")
      .order("start_time");

    setTimetable(timetableData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user, schoolId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !schoolId || !teacherId) return;

    setIsSubmitting(true);

    try {
      if (editingEntry) {
        const { error } = await supabase
          .from("timetable")
          .update({
            class_id: formData.class_id,
            subject: formData.subject,
            day_of_week: formData.day_of_week,
            start_time: formData.start_time,
            end_time: formData.end_time,
            room: formData.room || null,
          })
          .eq("id", editingEntry.id);

        if (error) throw error;
        toast({ title: "Schedule updated successfully" });
      } else {
        const { error } = await supabase.from("timetable").insert({
          school_id: schoolId,
          teacher_id: teacherId,
          class_id: formData.class_id,
          subject: formData.subject,
          day_of_week: formData.day_of_week,
          start_time: formData.start_time,
          end_time: formData.end_time,
          room: formData.room || null,
        });

        if (error) throw error;
        toast({ title: "Schedule added successfully" });
      }

      setIsDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateTimetable = async () => {
    if (!user || !schoolId || !teacherId || !generateConfig.class_id) return;
    if (generateConfig.selected_subjects.length === 0) {
      toast({ title: "Please select at least one subject", variant: "destructive" });
      return;
    }

    setIsGenerating(true);

    try {
      // Delete existing timetable entries for this class
      await supabase
        .from("timetable")
        .delete()
        .eq("class_id", generateConfig.class_id)
        .eq("teacher_id", teacherId);

      const entries: any[] = [];
      const subjectNames = subjects
        .filter(s => generateConfig.selected_subjects.includes(s.id))
        .map(s => s.name);

      let subjectIndex = 0;

      for (const day of generateConfig.days) {
        let currentTime = parseTime(generateConfig.start_time);

        for (let period = 1; period <= generateConfig.periods_per_day; period++) {
          // Add break after specified period
          if (period === generateConfig.break_after_period + 1) {
            currentTime = addMinutes(currentTime, generateConfig.break_duration);
          }

          const startTime = formatTime(currentTime);
          const endTime = formatTime(addMinutes(currentTime, generateConfig.period_duration));

          entries.push({
            school_id: schoolId,
            teacher_id: teacherId,
            class_id: generateConfig.class_id,
            subject: subjectNames[subjectIndex % subjectNames.length],
            day_of_week: day,
            start_time: startTime,
            end_time: endTime,
            room: null,
          });

          currentTime = addMinutes(currentTime, generateConfig.period_duration);
          subjectIndex++;
        }
      }

      const { error } = await supabase.from("timetable").insert(entries);

      if (error) throw error;

      toast({ 
        title: "Timetable generated successfully",
        description: `Created ${entries.length} schedule entries.`
      });
      
      setIsGenerateDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error generating timetable", description: error.message, variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  const parseTime = (time: string): number => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const addMinutes = (time: number, minutes: number): number => {
    return time + minutes;
  };

  const formatTime = (totalMinutes: number): string => {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this schedule entry?")) return;

    const { error } = await supabase.from("timetable").delete().eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Deleted" });
      fetchData();
    }
  };

  const handleEdit = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setFormData({
      class_id: entry.class_id,
      subject: entry.subject,
      day_of_week: entry.day_of_week,
      start_time: entry.start_time.slice(0, 5),
      end_time: entry.end_time.slice(0, 5),
      room: entry.room || "",
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      class_id: "",
      subject: "",
      day_of_week: selectedDay,
      start_time: "08:00",
      end_time: "08:45",
      room: "",
    });
    setEditingEntry(null);
  };

  const toggleSubject = (subjectId: string) => {
    setGenerateConfig(prev => ({
      ...prev,
      selected_subjects: prev.selected_subjects.includes(subjectId)
        ? prev.selected_subjects.filter(id => id !== subjectId)
        : [...prev.selected_subjects, subjectId]
    }));
  };

  const toggleDay = (day: number) => {
    setGenerateConfig(prev => ({
      ...prev,
      days: prev.days.includes(day)
        ? prev.days.filter(d => d !== day)
        : [...prev.days, day].sort()
    }));
  };

  const filteredTimetable = timetable.filter((t) => t.day_of_week === selectedDay);

  return (
    <DashboardLayout role="teacher" schoolName={schoolName}>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">My Timetable</h1>
            <p className="text-muted-foreground mt-1">
              Manage your weekly class schedule.
            </p>
          </div>
          <div className="flex gap-2">
            {/* Auto-Generate Dialog */}
            <Dialog open={isGenerateDialogOpen} onOpenChange={setIsGenerateDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Wand2 className="h-4 w-4 mr-2" />
                  Auto-Generate
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Auto-Generate Timetable</DialogTitle>
                  <DialogDescription>
                    Automatically create a weekly timetable based on your settings.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                  {classes.length === 0 ? (
                    <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-md text-destructive">
                      <AlertCircle className="h-5 w-5" />
                      <span className="text-sm">No classes assigned. Contact your admin.</span>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-2">
                        <Label>Select Class *</Label>
                        <Select
                          value={generateConfig.class_id}
                          onValueChange={(v) => setGenerateConfig({ ...generateConfig, class_id: v })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a class" />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.grade_level} - {cls.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid gap-2">
                        <Label>Select Subjects *</Label>
                        <div className="max-h-32 overflow-y-auto border rounded-md p-2 space-y-2">
                          {subjects.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No subjects available</p>
                          ) : (
                            subjects.map((subject) => (
                              <div key={subject.id} className="flex items-center space-x-2">
                                <Checkbox
                                  id={`gen-subject-${subject.id}`}
                                  checked={generateConfig.selected_subjects.includes(subject.id)}
                                  onCheckedChange={() => toggleSubject(subject.id)}
                                />
                                <label htmlFor={`gen-subject-${subject.id}`} className="text-sm cursor-pointer">
                                  {subject.name}
                                  {subject.code && (
                                    <span className="text-muted-foreground ml-1">({subject.code})</span>
                                  )}
                                </label>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2">
                        <Label>Days to Schedule</Label>
                        <div className="flex flex-wrap gap-2">
                          {DAYS.map((day, idx) => (
                            <div key={idx} className="flex items-center space-x-1">
                              <Checkbox
                                id={`day-${idx}`}
                                checked={generateConfig.days.includes(idx)}
                                onCheckedChange={() => toggleDay(idx)}
                              />
                              <label htmlFor={`day-${idx}`} className="text-xs cursor-pointer">
                                {day.slice(0, 3)}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label>Periods per Day</Label>
                          <Input
                            type="number"
                            min={1}
                            max={12}
                            value={generateConfig.periods_per_day}
                            onChange={(e) => setGenerateConfig({ 
                              ...generateConfig, 
                              periods_per_day: parseInt(e.target.value) || 7 
                            })}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Period Duration (min)</Label>
                          <Input
                            type="number"
                            min={20}
                            max={90}
                            value={generateConfig.period_duration}
                            onChange={(e) => setGenerateConfig({ 
                              ...generateConfig, 
                              period_duration: parseInt(e.target.value) || 40 
                            })}
                          />
                        </div>
                      </div>

                      <div className="grid gap-2">
                        <Label>Start Time</Label>
                        <Input
                          type="time"
                          value={generateConfig.start_time}
                          onChange={(e) => setGenerateConfig({ ...generateConfig, start_time: e.target.value })}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label>Break After Period</Label>
                          <Input
                            type="number"
                            min={1}
                            max={generateConfig.periods_per_day}
                            value={generateConfig.break_after_period}
                            onChange={(e) => setGenerateConfig({ 
                              ...generateConfig, 
                              break_after_period: parseInt(e.target.value) || 3 
                            })}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>Break Duration (min)</Label>
                          <Input
                            type="number"
                            min={5}
                            max={60}
                            value={generateConfig.break_duration}
                            onChange={(e) => setGenerateConfig({ 
                              ...generateConfig, 
                              break_duration: parseInt(e.target.value) || 30 
                            })}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <DialogFooter>
                  <Button 
                    onClick={handleGenerateTimetable} 
                    disabled={isGenerating || !generateConfig.class_id || generateConfig.selected_subjects.length === 0}
                  >
                    {isGenerating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Generate Timetable
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Manual Entry Dialog */}
            <Dialog
              open={isDialogOpen}
              onOpenChange={(open) => {
                setIsDialogOpen(open);
                if (!open) resetForm();
              }}
            >
              <DialogTrigger asChild>
                <Button onClick={() => setFormData((f) => ({ ...f, day_of_week: selectedDay }))}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Entry
                </Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleSubmit}>
                  <DialogHeader>
                    <DialogTitle>{editingEntry ? "Edit Schedule" : "Add Schedule"}</DialogTitle>
                    <DialogDescription>Set up your class schedule.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Day of Week *</Label>
                      <Select
                        value={formData.day_of_week.toString()}
                        onValueChange={(v) => setFormData({ ...formData, day_of_week: parseInt(v) })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DAYS.map((day, idx) => (
                            <SelectItem key={idx} value={idx.toString()}>
                              {day}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Class *</Label>
                      <Select
                        value={formData.class_id}
                        onValueChange={(v) => setFormData({ ...formData, class_id: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                        <SelectContent>
                          {classes.map((cls) => (
                            <SelectItem key={cls.id} value={cls.id}>
                              {cls.grade_level} - {cls.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Subject *</Label>
                      {subjects.length > 0 ? (
                        <Select
                          value={formData.subject}
                          onValueChange={(v) => setFormData({ ...formData, subject: v })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select subject" />
                          </SelectTrigger>
                          <SelectContent>
                            {subjects.map((subject) => (
                              <SelectItem key={subject.id} value={subject.name}>
                                {subject.name} {subject.code && `(${subject.code})`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={formData.subject}
                          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                          placeholder="e.g., Mathematics"
                          required
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Start Time *</Label>
                        <Input
                          type="time"
                          value={formData.start_time}
                          onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>End Time *</Label>
                        <Input
                          type="time"
                          value={formData.end_time}
                          onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Room (Optional)</Label>
                      <Input
                        value={formData.room}
                        onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                        placeholder="e.g., Room 101"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={isSubmitting || !formData.class_id}>
                      {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      {editingEntry ? "Update" : "Add"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Day Selector */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Select Day
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day, idx) => (
                <Button
                  key={idx}
                  variant={selectedDay === idx ? "default" : "outline"}
                  onClick={() => setSelectedDay(idx)}
                  size="sm"
                >
                  {day}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Timetable */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              {DAYS[selectedDay]} Schedule
            </CardTitle>
            {filteredTimetable.length > 0 && (
              <CardDescription>
                {filteredTimetable.length} period(s) scheduled
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : filteredTimetable.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No classes scheduled for {DAYS[selectedDay]}</p>
                <div className="flex justify-center gap-2 mt-4">
                  <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Manually
                  </Button>
                  <Button variant="outline" onClick={() => setIsGenerateDialogOpen(true)}>
                    <Wand2 className="h-4 w-4 mr-2" />
                    Auto-Generate
                  </Button>
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTimetable.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="font-medium">
                        {entry.start_time.slice(0, 5)} - {entry.end_time.slice(0, 5)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {entry.classes?.grade_level} - {entry.classes?.name}
                        </Badge>
                      </TableCell>
                      <TableCell>{entry.subject}</TableCell>
                      <TableCell>{entry.room || "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(entry)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(entry.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
