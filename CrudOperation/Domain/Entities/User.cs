namespace CrudOperation.Domain.Entities
{
  public class User
  {
    public int Id {get; set;}
    public string Name {get; set;} = string.Empty;
    public string Email {get; set;} = string.Empty;
    public string Roll {get; set;} = string.Empty;
    public bool IsEmailVerified { get; set; }
    public bool IsActive { get; set; } = true;  
    public bool IsApproved { get; set; } = true;
    public Student? Student {get; set;}
    public Teacher? Teacher {get; set;}
    public ICollection<Document> UploadDocuments {get; set;} = new List<Document>();
  }
}
