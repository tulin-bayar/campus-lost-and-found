using Microsoft.AspNetCore.Mvc;
using WebApplication1.Data;
using Microsoft.EntityFrameworkCore;
using WebApplication1.DTOs;
using WebApplication1.Models;

namespace WebApplication1.Controllers
{
    [ApiController]
    [Route("api/items")]
    public class ItemsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ItemsController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetItems()
        {
            var items = await _context.Items
                .AsNoTracking()
                .ToListAsync();

            return Ok(items);
        }
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetItem(int id)
        {
            var item = await _context.Items
                .AsNoTracking()
                .FirstOrDefaultAsync(item => item.Id == id);

            if (item == null)
            {
                return NotFound();
            }

            return Ok(item);
        }
        [HttpPost]
        public async Task<IActionResult> CreateItem(CreateItemDto dto)
        {
            var item = new Item
            {
                Title = dto.Title,
                Description = dto.Description,
                Type = dto.Type,
                Category = dto.Category,
                Color = dto.Color,
                Location = dto.Location,
                EventDate = dto.EventDate
            };

            _context.Items.Add(item);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetItem), new { id = item.Id }, item);
        }
    }
}