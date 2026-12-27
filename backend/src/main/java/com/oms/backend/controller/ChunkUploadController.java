package com.oms.backend.controller;

import com.oms.backend.common.ApiResponse;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * 大文件分片上传：前端将文件按 5MB 切片逐片上传，全部分片完成后合并为完整文件。
 * 适用于大体量 Excel 导入，避免单次请求过大和超时。
 */
@RestController
@RequestMapping("/api/uploads/chunks")
public class ChunkUploadController {

    private static final Pattern UPLOAD_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");
    private static final long MAX_CHUNK_SIZE = 10L * 1024 * 1024;
    private static final long MAX_FILE_SIZE = 300L * 1024 * 1024;
    private static final int MAX_TOTAL_CHUNKS = 1000;
    private static final List<String> ALLOWED_EXTENSIONS = List.of("xlsx", "xls");
    private static final Path CHUNK_ROOT = Paths.get("data/uploads/chunks").toAbsolutePath().normalize();
    private static final Path FILE_ROOT = Paths.get("data/uploads/files").toAbsolutePath().normalize();

    @PostMapping
    public ApiResponse<Map<String, Object>> uploadChunk(
            @RequestParam("uploadId") String uploadId,
            @RequestParam("index") int index,
            @RequestParam("total") int total,
            @RequestParam("file") MultipartFile file) throws IOException {
        validateUploadId(uploadId);
        if (total < 1 || total > MAX_TOTAL_CHUNKS) {
            throw new IllegalArgumentException("分片总数不合法");
        }
        if (index < 0 || index >= total) {
            throw new IllegalArgumentException("分片序号不合法");
        }
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("分片内容不能为空");
        }
        if (file.getSize() > MAX_CHUNK_SIZE) {
            throw new IllegalArgumentException("单个分片不能超过 10MB");
        }
        Path directory = resolveInside(CHUNK_ROOT, uploadId);
        Files.createDirectories(directory);
        file.transferTo(directory.resolve(index + ".part").toFile());
        return ApiResponse.success(Map.of(
                "uploadId", uploadId,
                "index", index,
                "total", total,
                "size", file.getSize()));
    }

    @PostMapping("/complete")
    public ApiResponse<Map<String, Object>> complete(@RequestBody Map<String, Object> body)
            throws IOException {
        String uploadId = body.get("uploadId") == null ? "" : String.valueOf(body.get("uploadId")).trim();
        validateUploadId(uploadId);
        Object totalValue = body.get("total");
        if (!(totalValue instanceof Number totalNumber)) {
            throw new IllegalArgumentException("分片总数不合法");
        }
        int total = totalNumber.intValue();
        if (total < 1 || total > MAX_TOTAL_CHUNKS) {
            throw new IllegalArgumentException("分片总数不合法");
        }
        String originalName = body.get("fileName") == null ? "" : String.valueOf(body.get("fileName")).trim();
        String extension = extensionOf(originalName);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException("仅支持 .xlsx / .xls 格式的 Excel 文件");
        }

        Path chunkDirectory = resolveInside(CHUNK_ROOT, uploadId);
        Path target = resolveInside(FILE_ROOT, uploadId + "." + extension);
        if (!Files.exists(target)) {
            long totalSize = 0;
            for (int index = 0; index < total; index++) {
                Path part = chunkDirectory.resolve(index + ".part");
                if (!Files.exists(part) || Files.size(part) == 0) {
                    throw new IllegalArgumentException("分片不完整，缺少第 " + (index + 1) + " 个分片");
                }
                totalSize += Files.size(part);
                if (totalSize > MAX_FILE_SIZE) {
                    throw new IllegalArgumentException("文件大小不能超过 "
                            + (MAX_FILE_SIZE / 1024 / 1024) + "MB");
                }
            }
            Files.createDirectories(FILE_ROOT);
            try (OutputStream output = new BufferedOutputStream(Files.newOutputStream(target))) {
                for (int index = 0; index < total; index++) {
                    Files.copy(chunkDirectory.resolve(index + ".part"), output);
                }
            }
        }
        long size = Files.size(target);
        deleteQuietly(chunkDirectory);
        return ApiResponse.success(Map.of(
                "fileId", uploadId,
                "fileName", originalName.length() > 255 ? originalName.substring(0, 255) : originalName,
                "format", extension,
                "size", size));
    }

    private void validateUploadId(String uploadId) {
        if (!StringUtils.hasText(uploadId) || !UPLOAD_ID_PATTERN.matcher(uploadId).matches()) {
            throw new IllegalArgumentException("上传标识不合法");
        }
    }

    private Path resolveInside(Path root, String name) {
        Path path = root.resolve(name).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("上传标识不合法");
        }
        return path;
    }

    private String extensionOf(String fileName) {
        int dot = fileName.lastIndexOf('.');
        if (dot < 0 || dot == fileName.length() - 1) {
            return "";
        }
        return fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private void deleteQuietly(Path directory) {
        if (!Files.exists(directory)) {
            return;
        }
        try (Stream<Path> paths = Files.walk(directory)) {
            paths.sorted((a, b) -> b.compareTo(a)).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ignored) {
        }
    }
}
