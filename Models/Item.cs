namespace WebApplication1.Models
{
    public class Item
    {
        public int Id { get; set; }

        public string Title { get; set; } = string.Empty;

        public string Description { get; set; } = string.Empty;

        public ItemType Type { get; set; }

        public string Category { get; set; } = string.Empty;

        public string Color { get; set; } = string.Empty;

        public string Location { get; set; } = string.Empty;

        public DateOnly EventDate { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public string? PhotoKey { get; set; }
    }
}
