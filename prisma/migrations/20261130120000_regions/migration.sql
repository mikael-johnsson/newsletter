-- AlterTable
ALTER TABLE "Subscriber" ADD COLUMN     "regions" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "JobAd" ADD COLUMN     "regionId" TEXT;
