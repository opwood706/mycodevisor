import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// train.csv 스키마 순서: PassengerId, Survived, Pclass, Name, Sex, Age, SibSp, Parch, Ticket, Fare, Cabin, Embarked
const TITANIC_COLUMNS = [
  "승객 번호",
  "생존 여부",
  "객실 등급",
  "이름",
  "성별",
  "나이",
  "형제·배우자 수",
  "부모·자녀 수",
  "티켓 번호",
  "요금",
  "객실 번호",
  "탑승 항구",
] as const;

export function TitanicDataTable() {
  return (
    <Table className="mt-4 text-xs">
      <TableHeader>
        <TableRow>
          {TITANIC_COLUMNS.map((column) => (
            <TableHead key={column} className="text-xs">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody />
    </Table>
  );
}
