import csv
from pathlib import Path


class TitanicService:
  # def_init_(self) 은 맨위로 올라가는 행위 init이 코딩에 맨위로 올라가 초기화 -> 속성
  # class 는 stateful이므로 default init이 필요함 
 def __init__(self):
    pass 

 def extract_train_data(self):
   train_path = Path(__file__).resolve().parent.parent / "data" / "train.csv" # titanic/data/train.csv
   with open(train_path, encoding="utf-8", newline="") as file:
     train_data = list(csv.DictReader(file)) # 한 줄(승객)을 딕셔너리 하나로 담은 리스트
   print(f"[TITANIC] train_data 길이: {len(train_data)}", flush=True)

   test_path = train_path.parent / "test.csv" # titanic/data/test.csv
   with open(test_path, encoding="utf-8", newline="") as file:
     test_data = list(csv.DictReader(file))
   test_count = len(test_data)

   count = len(train_data)
   survivor_count = sum(row["Survived"] == "1" for row in train_data) # Survived가 1인 승객 수
   summary = {
     "count": count,
     "test_count": test_count,
     "survivor_count": survivor_count,
     "survival_rate": round(survivor_count / count * 100, 2), # 생존율(%)
   }
   print(f"[TITANIC] Titanic data summary: {summary}", flush=True)
   return summary

if __name__ == "__main__":
  data = TitanicService().extract_train_data()
 