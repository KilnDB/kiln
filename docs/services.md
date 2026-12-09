# Services

Kiln runs various services within the monorepo. All of the apps included are needed to fully function Kiln.

## CDN

We use our CDN service to serve images and files for users. This is used as a extra perk and comes with the Enterprise tier plan. We store the files in a Cloudflare S3 bucket.

## API

Our API manages the whole operation basically. The API is used for login, auth, IP logging, etc. It is crucially needed to let users talk to their database so they can run their product. We are currently working on the V1 API as of now and don't plan to make a V2 API unless we need to.

## image-processor

The image processor explains itself, it processes images... maybe videos too... idk im too lazy to make it work. The images get sent to the CDN server and then sent to the S3 bucket.

## Database

We use PostgreSQL as our main SQL database so we can store user's info including GitHub token they authorized, image IDs, etc.
