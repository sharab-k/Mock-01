import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { ChipSelect } from '@/components/ui/chip-select';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { downloadClassResult } from '@/lib/marks/download-result';
import { GRADES, sectionsForGrade } from '@/lib/students/constants';
import { fetchSubjects, type Subject } from '@/lib/subjects/fetch';

// Download the result of one test (class, date, subject) as an Excel file. Used by Marks Admin and Super Admin.
export function ClassResultDownloadScreen() {
  const [grade, setGrade] = useState(GRADES[0]);
  const [section, setSection] = useState(sectionsForGrade(GRADES[0])[0]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectChoice, setSubjectChoice] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchSubjects().then((list) => { if (mounted) setSubjects(list); });
    return () => { mounted = false; };
  }, []);

  function handleGradeChange(g: typeof GRADES[number]) {
    setGrade(g);
    const valid = sectionsForGrade(g);
    if (!valid.includes(section)) setSection(valid[0]);
  }

  const gradeSubjects = useMemo(() => subjects.filter((s) => s.gradeLevel === grade).map((s) => s.name), [subjects, grade]);
  const subject = gradeSubjects.includes(subjectChoice) ? subjectChoice : '';
  const today = new Date().toISOString().slice(0, 10);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date) && date <= today;

  async function download() {
    setBusy(true);
    const res = await downloadClassResult({ grade, section, subject, date });
    setBusy(false);
    if (!res.ok) Alert.alert(res.notEnrolled ? 'This exam was not enrolled' : 'Could not download', res.error, [{ text: 'OK' }]);
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <ScreenHeader title="Download Result" onBack={() => router.back()} />
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText color="textSecondary">The whole class&apos;s result for one test, as an Excel file.</ThemedText>
          <ChipSelect label="Grade" options={GRADES} value={grade} onChange={handleGradeChange} />
          <ChipSelect label="Section" options={sectionsForGrade(grade)} value={section} onChange={setSection} />
          <TextField label="Exam date (YYYY-MM-DD)" value={date} onChangeText={(v) => setDate(v.replace(/[^\d-]/g, '').slice(0, 10))} keyboardType="numbers-and-punctuation" autoCapitalize="none" />
          {date.length === 10 && !dateValid && <ThemedText variant="small" color="textSecondary">Enter a real date that is not in the future.</ThemedText>}
          {gradeSubjects.length === 0 ? (
            <ThemedText variant="small" color="textMuted">No subjects set up for Grade {grade} yet.</ThemedText>
          ) : (
            <ChipSelect label="Subject" options={gradeSubjects} value={subject} onChange={setSubjectChoice} />
          )}
          <Button label="Download Excel" loading={busy} disabled={busy || !dateValid || !subject} onPress={download} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.four },
  content: { padding: Spacing.four, gap: Spacing.three },
});
