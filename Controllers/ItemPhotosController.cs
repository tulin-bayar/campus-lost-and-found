using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WebApplication1.Data;

namespace WebApplication1.Controllers;

[ApiController]
[Route("api/items/{id:int}/photo")]
public class ItemPhotosController : ControllerBase
{
    private const string BucketName = "campus-lost-found-tulin-2026";
    private const int MaxPhotoBytes = 5 * 1024 * 1024;

    private readonly AppDbContext _context;
    private readonly IAmazonS3 _s3;

    public ItemPhotosController(AppDbContext context, IAmazonS3 s3)
    {
        _context = context;
        _s3 = s3;
    }

    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] IFormFile file,
        CancellationToken cancellationToken)
    {
        var item = await _context.Items
            .FirstOrDefaultAsync(x => x.Id == idValue(), cancellationToken);

        if (item == null)
            return NotFound();

        if (item.PhotoKey != null)
            return Conflict("This item already has a photo.");

        if (file == null || file.Length == 0 || file.Length > MaxPhotoBytes)
            return BadRequest("Choose a photo up to 5 MB.");

        using var buffer = new MemoryStream();
        await file.CopyToAsync(buffer, cancellationToken);
        var bytes = buffer.ToArray();

        // Check the actual file signature instead of trusting the filename.
        bool isJpeg = bytes.Length >= 3
            && bytes[0] == 0xFF
            && bytes[1] == 0xD8
            && bytes[2] == 0xFF;

        bool isPng = bytes.Length >= 8
            && bytes.AsSpan(0, 8).SequenceEqual(
                new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 });

        if (!isJpeg && !isPng)
            return BadRequest("Only JPEG and PNG photos are supported.");

        var extension = isPng ? "png" : "jpg";
        var contentType = isPng ? "image/png" : "image/jpeg";
        var key = $"items/{item.Id}/{Guid.NewGuid():N}.{extension}";

        buffer.Position = 0;

        await _s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = BucketName,
            Key = key,
            InputStream = buffer,
            ContentType = contentType
        }, cancellationToken);

        item.PhotoKey = key;

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            // Remove the uploaded object if saving its database reference fails.
            await _s3.DeleteObjectAsync(
                BucketName, key, CancellationToken.None);
            throw;
        }

        return Ok(new { photoUrl = $"/api/items/{item.Id}/photo" });
    }

    [HttpGet]
    public async Task<IActionResult> GetPhoto(
        [FromRoute] int id,
        CancellationToken cancellationToken)
    {
        var item = await _context.Items.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (item?.PhotoKey == null)
            return NotFound();

        using var response = await _s3.GetObjectAsync(
            BucketName, item.PhotoKey, cancellationToken);

        using var buffer = new MemoryStream();
        await response.ResponseStream.CopyToAsync(buffer, cancellationToken);

        var contentType = item.PhotoKey.EndsWith(".png")
            ? "image/png"
            : "image/jpeg";

        return File(buffer.ToArray(), contentType);
    }

    private int idValue() =>
        int.Parse(RouteData.Values["id"]!.ToString()!);
}