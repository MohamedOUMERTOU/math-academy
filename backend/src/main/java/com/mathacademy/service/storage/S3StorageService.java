package com.mathacademy.service.storage;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.exception.StorageException;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.AbstractResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;

/**
 * Stores files in an S3-compatible bucket (MinIO in Docker). The bucket stays private: browsers load
 * protected files through short-lived pre-signed URLs, and the API reads thumbnails itself.
 */
@Slf4j
@Service
@ConditionalOnProperty(prefix = "academy.storage", name = "type", havingValue = "s3")
public class S3StorageService implements StorageService {

    private final S3Client client;
    private final S3Presigner presigner;
    private final String bucket;
    private final Duration urlTtl;

    public S3StorageService(AcademyProperties properties) {
        AcademyProperties.S3 s3 = properties.storage().s3();
        if (s3 == null) {
            throw new IllegalStateException("academy.storage.s3 must be configured when academy.storage.type=s3");
        }
        var credentials = StaticCredentialsProvider.create(AwsBasicCredentials.create(s3.accessKey(), s3.secretKey()));
        var pathStyle = S3Configuration.builder().pathStyleAccessEnabled(true).build();
        Region region = Region.of(s3.region());
        this.client = S3Client.builder()
                .endpointOverride(URI.create(s3.endpoint()))
                .region(region)
                .credentialsProvider(credentials)
                .serviceConfiguration(pathStyle)
                .build();
        // Signed for the host the browser uses, which differs from the internal Docker host (minio:9000)
        this.presigner = S3Presigner.builder()
                .endpointOverride(URI.create(s3.publicEndpoint()))
                .region(region)
                .credentialsProvider(credentials)
                .serviceConfiguration(pathStyle)
                .build();
        this.bucket = s3.bucket();
        this.urlTtl = Duration.ofSeconds(properties.storage().signedUrlTtlSeconds());
        if (s3.createBucket()) {
            ensureBucket();
        }
        log.info("S3 file storage: bucket '{}' at {} (public {})", bucket, s3.endpoint(), s3.publicEndpoint());
    }

    @Override
    public StoredObject store(String folder, MultipartFile file) {
        String original = StorageKeys.checkedOriginalName(folder, file);
        String key = StorageKeys.newKey(folder, original);
        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(file.getContentType())
                .build();
        try (InputStream in = file.getInputStream()) {
            client.putObject(request, RequestBody.fromInputStream(in, file.getSize()));
        } catch (IOException | SdkException e) {
            throw new StorageException("Failed to store file", e);
        }
        return new StoredObject(key, original, file.getContentType(), file.getSize());
    }

    @Override
    public Resource load(String key) {
        if (!exists(key)) {
            throw new StorageException("File not found: " + key);
        }
        return new S3ObjectResource(key);
    }

    @Override
    public void delete(String key) {
        if (key == null) {
            return;
        }
        try {
            client.deleteObject(b -> b.bucket(bucket).key(key));
        } catch (SdkException e) {
            log.warn("Could not delete {}: {}", key, e.getMessage());
        }
    }

    @Override
    public boolean exists(String key) {
        return key != null && head(key).isPresent();
    }

    @Override
    public Optional<SignedUrlService.SignedUrl> presignedUrl(String key, String downloadName) {
        String filename = StringUtils.hasText(downloadName) ? downloadName : "file";
        GetObjectRequest get = GetObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .responseContentDisposition(
                        ContentDisposition.inline().filename(filename, StandardCharsets.UTF_8).build().toString())
                .build();
        try {
            PresignedGetObjectRequest signed = presigner.presignGetObject(
                    r -> r.signatureDuration(urlTtl).getObjectRequest(get));
            return Optional.of(new SignedUrlService.SignedUrl(signed.url().toString(), signed.expiration()));
        } catch (SdkException e) {
            throw new StorageException("Failed to sign URL", e);
        }
    }

    @PreDestroy
    void close() {
        presigner.close();
        client.close();
    }

    private Optional<HeadObjectResponse> head(String key) {
        try {
            return Optional.of(client.headObject(b -> b.bucket(bucket).key(key)));
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return Optional.empty();
            }
            throw new StorageException("Failed to read file metadata", e);
        } catch (SdkException e) {
            throw new StorageException("Failed to read file metadata", e);
        }
    }

    private void ensureBucket() {
        try {
            client.headBucket(b -> b.bucket(bucket));
        } catch (NoSuchBucketException e) {
            client.createBucket(b -> b.bucket(bucket));
            log.info("Created bucket '{}'", bucket);
        } catch (SdkException e) {
            throw new StorageException("Cannot reach bucket '" + bucket + "'", e);
        }
    }

    /** Streams an object on demand; size and date come from a HEAD request so the body is read only once. */
    private final class S3ObjectResource extends AbstractResource {

        private final String key;

        private S3ObjectResource(String key) {
            this.key = key;
        }

        @Override
        public String getFilename() {
            return key.substring(key.lastIndexOf('/') + 1);
        }

        @Override
        public String getDescription() {
            return "S3 object [" + bucket + "/" + key + "]";
        }

        @Override
        public boolean exists() {
            return S3StorageService.this.exists(key);
        }

        @Override
        public long contentLength() throws IOException {
            return metadata().contentLength();
        }

        @Override
        public long lastModified() throws IOException {
            return metadata().lastModified().toEpochMilli();
        }

        @Override
        public InputStream getInputStream() throws IOException {
            try {
                return client.getObject(b -> b.bucket(bucket).key(key));
            } catch (S3Exception e) {
                throw e.statusCode() == 404 ? new FileNotFoundException(getDescription()) : new IOException(e);
            } catch (SdkException e) {
                throw new IOException(e);
            }
        }

        private HeadObjectResponse metadata() throws FileNotFoundException {
            return head(key).orElseThrow(() -> new FileNotFoundException(getDescription()));
        }
    }
}
