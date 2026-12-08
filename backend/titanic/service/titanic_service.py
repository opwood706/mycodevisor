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
   return train_data

if __name__ == "__main__":
  data = TitanicService().extract_train_data()
 