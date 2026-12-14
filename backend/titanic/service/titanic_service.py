import csv
from pathlib import Path

import pandas as pd

# (csv 컬럼, 응답 피처명, 척도, 처리 방법 후보). 예측 대상인 Survived는 피처가 아니므로 뺀다.
FEATURE_SPECS = [
  ("PassengerId", "PassengerId", "nominal", ["keep"]),
  ("Pclass", "Pclass", "ordinal", ["keep", "one_hot"]),
  ("Name", "Name", "nominal", ["extract_title"]),
  ("Sex", "Gender", "nominal", ["label_encode", "one_hot"]),
  ("Age", "Age", "ratio", ["age_group", "fill_median", "fill_mean"]),
  ("SibSp", "SibSp", "ratio", ["keep", "clip_outlier", "family_size"]),
  ("Parch", "Parch", "ratio", ["keep", "clip_outlier", "family_size"]),
  ("Ticket", "Ticket", "nominal", ["ticket_group_size"]),
  ("Fare", "Fare", "ratio", ["fare_group", "fill_median_log", "fill_median_clip"]),
  ("Cabin", "Cabin", "nominal", ["has_value", "extract_deck"]),
  ("Embarked", "Embarked", "nominal", ["fill_mode_label", "fill_mode_one_hot"]),
]

# 기존 피처로 새로 만드는 파생 피처: Title은 Name, AgeBand는 Age, FareBand는 Fare에서 나온다.
DERIVED_FEATURES = [
  {"name": "Title", "data_type": "string", "scale": "nominal", "treatments": ["label_encode", "one_hot"]},
  {"name": "AgeBand", "data_type": "string", "scale": "ordinal", "treatments": ["label_encode", "one_hot"]},
  {"name": "FareBand", "data_type": "string", "scale": "ordinal", "treatments": ["label_encode", "one_hot"]},
]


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

 def extract_features(self):
   data_path = Path(__file__).resolve().parent.parent / "data"
   train = pd.read_csv(data_path / "train.csv")
   test = pd.read_csv(data_path / "test.csv")

   features = []
   for column, name, scale, treatments in FEATURE_SPECS:
     values = train[column]
     if pd.api.types.is_integer_dtype(values):
       data_type = "int"
     elif pd.api.types.is_float_dtype(values):
       data_type = "float"
     else:
       data_type = "string"

     outlier_count = None
     if scale == "ratio": # 번호나 등급은 크기 비교가 의미 없으므로 이상치를 세지 않는다.
       q1, q3 = values.quantile(0.25), values.quantile(0.75)
       margin = (q3 - q1) * 1.5
       outlier_count = int(((values < q1 - margin) | (values > q3 + margin)).sum())

     features.append({
       "name": name,
       "data_type": data_type,
       "scale": scale,
       "train_missing_count": int(values.isna().sum()),
       "test_missing_count": int(test[column].isna().sum()),
       "train_outlier_count": outlier_count,
       "treatments": treatments,
     })
   return {"features": features, "derived_features": DERIVED_FEATURES}

if __name__ == "__main__":
  data = TitanicService().extract_train_data()
 