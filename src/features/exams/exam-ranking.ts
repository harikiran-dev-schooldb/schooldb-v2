type RankCandidate = {
  studentId: string;
  status: "PASS" | "FAIL" | "PENDING";
  percentage: number;
  totalObtained: number;
  totalMaxMarks: number;
  fullName: string;
};

export function rankPassingStudents<T extends RankCandidate>(
  students: readonly T[],
  groupKey: (student: T) => string = () => "",
): (T & { rank: number })[] {
  const groups = new Map<string, T[]>();
  for (const student of students) {
    if (student.status !== "PASS" || student.totalMaxMarks <= 0) continue;
    const key = groupKey(student);
    const group = groups.get(key) ?? [];
    group.push(student);
    groups.set(key, group);
  }

  return [...groups.values()].flatMap((group) => {
    group.sort((a, b) =>
      b.percentage - a.percentage ||
      b.totalObtained - a.totalObtained ||
      a.fullName.localeCompare(b.fullName),
    );
    let rank = 0;
    return group.map((student, index) => {
      const previous = group[index - 1];
      if (!previous || previous.percentage !== student.percentage ||
          previous.totalObtained !== student.totalObtained) {
        rank = index + 1;
      }
      return { ...student, rank };
    });
  });
}
