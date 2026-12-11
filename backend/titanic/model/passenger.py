import math
import re


def _to_number(value):
    # csv 원본 문자열("7.25")은 숫자로 바꾸고, 빈 값(None, NaN, "")은 None으로 돌려준다.
    if value is None:
        return None
    if isinstance(value, str):
        value = value.strip()
        return float(value) if value else None
    if math.isnan(value):
        return None
    return value

    #승객명단 #Service와 Model은 oop이기 때문에 class로 만들었다.
class Passenger:

    def __init__(self, PassengerId, Survived, Pclass, Name, Gender, Age, SibSp, Parch, Ticket, Fare, Cabin, Embarked):
        self._PassengerId = PassengerId
        self._Survived = Survived
        self._Pclass = Pclass
        self._Name = Name
        self._Gender = Gender
        self._Age = Age
        self._SibSp = SibSp
        self._Parch = Parch
        self._Ticket = Ticket
        self._Fare = Fare
        self._Cabin = Cabin
        self._Embarked = Embarked
        #얘내는 생성자 , 또는 constructor라고 부른다. 객체를 생성할 때 호출되는 함수이다. 직역하면 건설자. 
        # self는 객체 자신을 가리킨다. self는 인스턴스 메서드의 첫 번째 매개변수로 사용되며, 해당 메서드가 호출될 때 자동으로 전달된다. 
        # self를 통해 객체의 속성에 접근하고, 다른 메서드를 호출할 수 있다.

    def encode_gender(self):
        # male은 1, female은 2로 인코딩한다.
        gender_codes = {"male": 1, "female": 2}
        if self._Gender not in gender_codes:
            raise ValueError(f"알 수 없는 성별 값: {self._Gender}")
        return gender_codes[self._Gender]

    def encode_embarked(self):
        # S는 1, C는 2, Q는 3으로 인코딩한다.
        embarked_codes = {"S": 1, "C": 2, "Q": 3}
        # 승선 항구가 비어 있으면(None, NaN, "") 몰래 승선한 것으로 보고, 해당 이슈가 있던 S(1)에 포함한다.
        if self._Embarked is None or (isinstance(self._Embarked, float) and math.isnan(self._Embarked)) \
                or (isinstance(self._Embarked, str) and not self._Embarked.strip()):
            return embarked_codes["S"]
        if self._Embarked not in embarked_codes:
            raise ValueError(f"알 수 없는 탑승 항구 값: {self._Embarked}")
        return embarked_codes[self._Embarked]

    def encode_fare(self):
        # train.csv 요금을 승객 수가 같도록 3등분한 경계값(1/3, 2/3 분위수)으로 나눈다.
        # 상(26.0 초과)은 1, 중(8.6625 초과 26.0 이하)은 2, 하(8.6625 이하)는 3.
        # 요금이 비어 있으면(None, NaN, "") 몰래 승선한 자의 것으로 보고, 가장 싼 값인 3을 할당한다.
        fare = _to_number(self._Fare)
        if fare is None:
            return 3
        if fare > 26.0:
            return 1
        if fare > 8.6625:
            return 2
        return 3

    def encode_age(self):
        # 나이가 비어 있으면(None, NaN, "") "나이 모름"을 별도 값 0으로 둔다.
        # 유아기(12세 이하) 1, 청소년기(19세 이하) 2, 청년(39세 이하) 3, 중년(59세 이하) 4, 노년(60세 이상) 5.
        age = _to_number(self._Age)
        if age is None:
            return 0
        if age <= 12:
            return 1
        if age <= 19:
            return 2
        if age <= 39:
            return 3
        if age <= 59:
            return 4
        return 5

    def encode_title(self):
        # 이름의 쉼표와 마침표 사이 타이틀(예: "Braund, Mr. Owen Harris" -> "Mr")을 그룹으로 합치지 않고 하나씩 인코딩한다.
        # 번호는 train.csv 인원이 많은 순서이고, test.csv에만 있는 Dona는 마지막 18번이다.
        title_codes = {
            "Mr": 1, "Miss": 2, "Mrs": 3, "Master": 4, "Dr": 5, "Rev": 6,
            "Major": 7, "Mlle": 8, "Col": 9, "Don": 10, "Mme": 11, "Ms": 12,
            "Lady": 13, "Sir": 14, "Capt": 15, "the Countess": 16, "Jonkheer": 17, "Dona": 18,
        }
        match = re.search(r",\s*([^.]+)\.", self._Name)
        title = match.group(1) if match else None
        if title not in title_codes:
            raise ValueError(f"알 수 없는 타이틀 값: {title}")
        return title_codes[title]


def _make_property(name):
    # 같은 이름의 getter/setter를 만들어 self._<name>에 읽고 쓴다.
    return property(
        lambda self: getattr(self, f"_{name}"),
        lambda self, value: setattr(self, f"_{name}", value),
    )


for _field in ("PassengerId", "Survived", "Pclass", "Name", "Gender", "Age",
               "SibSp", "Parch", "Ticket", "Fare", "Cabin", "Embarked"):
    setattr(Passenger, _field, _make_property(_field))
