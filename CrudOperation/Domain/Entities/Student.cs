namespace CrudOperation.Domain.Entities 
{
  public class Student
  {
    public int Id {get; set;}
    public int UserId {get; set;}
    public string Name {get; set;} = string.Empty;
    public string Email {get; set;} = string.Empty; 
    public int Age {get; set;}
    public string Course {get; set;} = string.Empty;
    public int? CourseId { get; set; }
    public Course? AcademicCourse { get; set; }
    public bool IsActive {get; set;} = true;
    public double Marks {get; set;}
    public User? User {get; set;}
    public ICollection<Document> Documents {get; set;} = new List<Document>();
  }
}
