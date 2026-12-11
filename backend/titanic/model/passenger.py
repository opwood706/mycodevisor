    #승객명단 #Service와 Model은 oop이기 때문에 class로 만들었다.
class Passenger:

    def __init__(self, PassengerId, Survived, Pclass, Name, Gender, Age, SibSp, Parch, Ticket, Fare, Cabin, Embarked):
        self.PassengerId = PassengerId
        self.Survived = Survived
        self.Pclass = Pclass
        self.Name = Name
        self.Gender = Gender
        self.Age = Age
        self.SibSp = SibSp
        self.Parch = Parch
        self.Ticket = Ticket
        self.Fare = Fare
        self.Cabin = Cabin
        self.Embarked = Embarked
