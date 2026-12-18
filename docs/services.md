# Services

Kiln consists of several services and supporting infrastructure components that make up the platform.

The services are maintained within a single monorepo, with each application responsible for a specific part of Kiln.

## Services

- `api` - Main platform API
- `cdn` - File and image delivery
- `image-processor` - Image processing
- `runner` - Application and container execution
- `website` - Kiln website
- `postgresql` - Primary platform database
- `cloudflare-r2` - Object storage for CDN files

## API

The API is the central entry point for Kiln. It handles platform operations and communication between users, the website, and other services.

The API is responsible for authentication, account management, IP logging, permissions, and database access management.

The API is also responsible for managing user resources and allowing users to interact with their databases.

We are currently developing the V1 API. There are currently no plans for a V2 API unless future requirements make one necessary.

## CDN

The CDN service is used for serving images and files to users.

Files are stored in a Cloudflare R2 bucket, which acts as the persistent object storage for the CDN.

The CDN is offered as an additional benefit under the Enterprise subscription tier.

The CDN and object storage are separate components. The CDN handles file delivery, while R2 provides persistent storage.

## Image Processor

The image processor handles image processing operations for Kiln.

Images are processed before being stored and served through the CDN. Once processing is complete, the resulting files are sent to the CDN storage pipeline and stored in the associated R2 bucket.

Video processing may be supported in the future.

## Runner

The runner is responsible for executing customer applications deployed to Kiln.

It manages the runtime environments in which customer applications run, handling their execution within containers.

The runner is a core component of Kiln's application hosting functionality.

## Website

The website is the frontend for Kiln.

It provides users with an interface to interact with the platform, manage their resources, and access Kiln's functionality.

## Other Services

These components provide supporting functionality for the platform and are not necessarily exposed publicly.

- `postgresql` - Primary platform database
- `cloudflare-r2` - Object storage

### PostgreSQL

PostgreSQL is used as Kiln's primary platform database.

It stores internal platform information, including user accounts, authorized GitHub integration credentials, image IDs, and other platform-related data.

This database is separate from the databases provisioned for Kiln users.

### Cloudflare R2

Cloudflare R2 is used for persistent object storage.

It stores files uploaded to Kiln's CDN and provides the underlying storage layer independently of the CDN application.
