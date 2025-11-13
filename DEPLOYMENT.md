# GPaaS Platform - AWS Deployment Guide

## Prerequisites

- AWS CLI installed and configured with credentials
- Docker installed locally
- API Keys ready:
  - Pinecone API Key
  - OpenAI API Key

> **Note for Windows Users:** This guide includes both Bash and PowerShell commands. PowerShell commands are marked with `# PowerShell` comments.

## Environment: Development

**Pinecone Index:** `gpaas-index`  
**AWS Region:** `us-east-1`  
**Stack Name:** `gpaas-platform`

---

## Step-by-Step Deployment

### Step 0: Verify Prerequisites

**Check Docker is running:**
```powershell
docker ps
```
If you see "error during connect", start Docker Desktop and wait for it to fully start.

**Check AWS CLI:**
```powershell
aws --version
```

**Check Git Bash (for deploy.sh script):**
```powershell
& "C:\Program Files\Git\bin\bash.exe" --version
```

---

### Step 1: Prepare AWS Infrastructure Parameters

Create the parameters file with your API keys:

**PowerShell:**
```powershell
Copy-Item infra/parameters.template.json infra/parameters.json
```

**Bash:**
```bash
cp infra/parameters.template.json infra/parameters.json
```

Edit `infra/parameters.json`:

```json
[
  {
    "ParameterKey": "AWSAccessKeyId",
    "ParameterValue": "YOUR_AWS_ACCESS_KEY_ID"
  },
  {
    "ParameterKey": "AWSSecretAccessKey",
    "ParameterValue": "YOUR_AWS_SECRET_ACCESS_KEY"
  },
  {
    "ParameterKey": "PineconeApiKey",
    "ParameterValue": "YOUR_PINECONE_API_KEY"
  },
  {
    "ParameterKey": "PineconeIndex",
    "ParameterValue": "gpaas-index"
  },
  {
    "ParameterKey": "PineconeEnv",
    "ParameterValue": "us-east-1"
  },
  {
    "ParameterKey": "OpenAIApiKey",
    "ParameterValue": "YOUR_OPENAI_API_KEY"
  },
  {
    "ParameterKey": "OpenAIModel",
    "ParameterValue": "gpt-4o-mini"
  },
  {
    "ParameterKey": "OpenAIEmbeddingModel",
    "ParameterValue": "text-embedding-ada-002"
  },
  {
    "ParameterKey": "LLMProvider",
    "ParameterValue": "openai"
  },
  {
    "ParameterKey": "CompanyName",
    "ParameterValue": "GPaaS Platform"
  },
  {
    "ParameterKey": "CompanyEmail",
    "ParameterValue": "your-email@example.com"
  },
  {
    "ParameterKey": "UseSwarm",
    "ParameterValue": "true"
  },
  {
    "ParameterKey": "Environment",
    "ParameterValue": "development"
  }
]
```

⚠️ **SECURITY WARNING:** 
- **Development Only:** This method stores sensitive credentials in plaintext `parameters.json`
- **Never commit** `infra/parameters.json` to git (it's in `.gitignore`)
- **Production:** Use AWS Secrets Manager instead (see "Production Security" section below)
- The `.gitignore` file already excludes `parameters.json` and `.env` files

---

### Step 2: Set AWS Configuration

**PowerShell:**
```powershell
$env:AWS_REGION = "us-east-1"
$env:STACK_NAME = "gpaas-platform"
```

**Bash (Git Bash/WSL):**
```bash
export AWS_REGION=us-east-1
export STACK_NAME=gpaas-platform
```

Verify your AWS credentials:

```bash
### Step 3: Run Deployment Script

The `deploy.sh` script automates the entire deployment process.

**PowerShell (recommended):**
```powershell
# Run using Git Bash
& "C:\Program Files\Git\bin\bash.exe" deploy.sh
```

**Alternative - if Git Bash path is different:**
```powershell
# Find Git Bash location
Get-Command git | Select-Object -ExpandProperty Source
# Then run: & "path\to\Git\bin\bash.exe" deploy.sh
```

**Git Bash/WSL:**
```bash
chmod +x deploy.sh
./deploy.sh
```

> **Note:** The deploy.sh script requires Bash. If you don't have Git Bash or WSL, install [Git for Windows](https://git-scm.com/download/win) which includes Git Bash. Step 3: Run Deployment Script

The `deploy.sh` script automates the entire deployment process:

```bash
chmod +x deploy.sh
./deploy.sh
```

**What the script does:**

1. **Creates ECR Repositories** (if they don't exist):
   - `gpaas-query-service`
   - `gpaas-ingestion-service`
   - `gpaas-frontend`

2. **Builds Docker Images** for all 3 services:
   - Query Service (includes deletion functionality)
   - Ingestion Service
   - Frontend (React + Nginx)

3. **Pushes Images to ECR:**
   - Tags images with AWS Account ID
   - Authenticates with ECR
   - Pushes to repositories

4. **Deploys CloudFormation Stack:**
   - Creates VPC with public/private subnets
   - Creates Application Load Balancer
   - Creates ECS Fargate cluster
   - Deploys 3 services with auto-scaling
   - Configures health checks

5. **Updates ECS Services:**
   - Forces new deployment with latest images
   - Waits for services to stabilize

**Deployment Time:** ~10-15 minutes for initial creation

---

### Step 4: Monitor Deployment Progress

The script shows real-time progress. You can also monitor in AWS Console:

```bash
# Check CloudFormation stack status
aws cloudformation describe-stacks \
  --stack-name gpaas-platform \
  --region us-east-1

# Check ECS services
aws ecs list-services \
  --cluster gpaas-platform-cluster \
  --region us-east-1

# View CloudFormation events
aws cloudformation describe-stack-events \
  --stack-name gpaas-platform \
  --region us-east-1 \
  --max-items 20
```

---

### Step 5: Get Application URL

After deployment completes, the script outputs the Load Balancer URL:

```
Application URL: http://gpaas-platform-alb-123456789.us-east-1.elb.amazonaws.com
```

Or retrieve it manually:

```bash
aws cloudformation describe-stacks \
  --stack-name gpaas-platform \
  --region us-east-1 \
  --query 'Stacks[0].Outputs[?OutputKey==`LoadBalancerURL`].OutputValue' \
  --output text
```

**Note:** ECS services may take 2-3 minutes to fully start after stack creation.

---

### Step 6: Verify Deployment

Check that all services are healthy:

```bash
# Check ECS task status
aws ecs describe-tasks \
  --cluster gpaas-platform-cluster \
  --tasks $(aws ecs list-tasks --cluster gpaas-platform-cluster --query 'taskArns[0]' --output text) \
  --region us-east-1

# Test health endpoints (replace with your ALB URL)
curl http://your-alb-url.elb.amazonaws.com/health
```

Access the application in your browser using the Load Balancer URL.

---

## Services Deployed

| Service | Port | Purpose |
|---------|------|---------|
| Query Service | 8005 | Queries, workflows, agents, data deletion |
| Ingestion Service | 8001 | Document ingestion & processing |
| Frontend | 80 | React UI with Nginx |

**Note:** No separate deletion service - deletion is integrated into Query Service via `/delete_namespace` endpoint.

---

## Updating Deployment

To deploy code changes:

```bash
# Just run the deploy script again
./deploy.sh
```

The script will:
- Rebuild Docker images
- Push new images to ECR
- Update existing CloudFormation stack
- Force ECS services to use new images

**Update Time:** ~5-8 minutes

---

## Viewing Logs

### CloudWatch Logs

```bash
# Query Service logs
aws logs tail /ecs/gpaas-query-service --follow --region us-east-1

# Ingestion Service logs
aws logs tail /ecs/gpaas-ingestion-service --follow --region us-east-1

# Frontend logs
aws logs tail /ecs/gpaas-frontend --follow --region us-east-1
```

### ECS Console

1. Go to AWS ECS Console
2. Select `gpaas-platform-cluster`
3. Click on a service
4. Click "Logs" tab

---

## Troubleshooting

### Deployment Fails

**Check CloudFormation events:**
```bash
aws cloudformation describe-stack-events \
  --stack-name gpaas-platform \
  --region us-east-1
```

**Common issues:**
- **API Keys Invalid:** Check `infra/parameters.json` values
- **VPC Limits:** Check AWS service quotas
- **ECR Authentication:** Re-run ECR login command

### Services Not Starting

**Check ECS service events:**
```bash
aws ecs describe-services \
  --cluster gpaas-platform-cluster \
  --services gpaas-platform-query-service \
  --region us-east-1
```

**Common issues:**
- **Environment variables missing:** Check task definition
- **Health check failing:** Check CloudWatch logs
- **Image pull errors:** Verify ECR images exist

### Docker Build Fails

**Re-authenticate with ECR:**
```bash
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  $(aws sts get-caller-identity --query Account --output text).dkr.ecr.us-east-1.amazonaws.com
```

**Rebuild specific service:**
```bash
# Query Service
docker build -f Dockerfile.query -t gpaas-query-service .

# Ingestion Service
docker build -f Dockerfile.ingestion -t gpaas-ingestion-service .

# Frontend
docker build -f Dockerfile.frontend -t gpaas-frontend .
```

---

## Cost Estimation (Development Environment)

Approximate monthly costs for development:

| Service | Cost |
|---------|------|
| ECS Fargate (3 tasks) | ~$50-70 |
| Application Load Balancer | ~$20 |
| NAT Gateway | ~$35 |
| CloudWatch Logs | ~$5 |
| Data Transfer | ~$10 |
| **Total** | **~$120-140/month** |

**Cost Optimization Tips:**
- Stop ECS tasks when not in use
- Use smaller Fargate task sizes (256 CPU, 512 MB)
- Delete stack when not needed: `aws cloudformation delete-stack --stack-name gpaas-platform`

---

## Deleting Deployment

To completely remove all AWS resources:

```bash
# Delete CloudFormation stack
aws cloudformation delete-stack \
  --stack-name gpaas-platform \
  --region us-east-1

# Wait for deletion to complete
aws cloudformation wait stack-delete-complete \
  --stack-name gpaas-platform \
  --region us-east-1
```

**Optional:** Delete ECR repositories and images:

```bash
# Delete ECR repositories (removes all images)
aws ecr delete-repository \
  --repository-name gpaas-query-service \
  --force \
  --region us-east-1

aws ecr delete-repository \
  --repository-name gpaas-ingestion-service \
  --force \
  --region us-east-1

aws ecr delete-repository \
  --repository-name gpaas-frontend \
  --force \
  --region us-east-1
```

---

## Security Best Practices

### Current Setup (Development)
✅ **What's Currently Secure:**
- `parameters.json` is in `.gitignore` (never committed to git)
- CloudFormation parameters use `NoEcho: true` (not visible in console/logs)
- Environment variables in ECS tasks are encrypted at rest

⚠️ **Current Limitations:**
- API keys stored in plaintext `parameters.json` on your local machine
- Anyone with access to CloudFormation stack can see parameter values
- Not suitable for production environments with compliance requirements

### Production Security (Recommended)

For production deployments, use **AWS Secrets Manager**:

1. **Store secrets in AWS Secrets Manager:**
```powershell
# Store Pinecone API Key
aws secretsmanager create-secret `
  --name gpaas/pinecone-api-key `
  --secret-string "your-pinecone-api-key" `
  --region us-east-1

# Store OpenAI API Key
aws secretsmanager create-secret `
  --name gpaas/openai-api-key `
  --secret-string "your-openai-api-key" `
  --region us-east-1
```

2. **Update CloudFormation template** to reference secrets:
```yaml
Environment:
  - Name: PINECONE_API_KEY
    ValueFrom: arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:gpaas/pinecone-api-key
  - Name: OPENAI_API_KEY
    ValueFrom: arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:gpaas/openai-api-key
```

3. **Benefits:**
   - Secrets encrypted with AWS KMS
   - Automatic rotation support
   - Audit logging via CloudTrail
   - Fine-grained IAM access control
   - No secrets in CloudFormation parameters

### Security Checklist

**Before deploying to production:**

- [ ] Move all API keys to AWS Secrets Manager
- [ ] Remove AWS credentials from parameters (use IAM roles instead)
- [ ] Enable CloudTrail for audit logging
- [ ] Configure VPC security groups (restrict to necessary ports)
- [ ] Enable AWS GuardDuty for threat detection
- [ ] Set up AWS Config for compliance monitoring
- [ ] Use IAM roles with least-privilege permissions
- [ ] Enable MFA for AWS Console access
- [ ] Configure automatic secret rotation
- [ ] Set up CloudWatch alarms for suspicious activity

**Current development setup checklist:**

- [ ] `parameters.json` not committed to git (verify with `git status`)
- [ ] `.env` file not committed to git
- [ ] Local `parameters.json` file permissions restricted (not world-readable)
- [ ] Use separate AWS accounts for dev/staging/production
- [ ] Rotate API keys regularly

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     Application Load Balancer                    │
│                  (gpaas-platform-alb)                            │
└────────────────────────────┬────────────────────────────────────┘
                             │
            ┌────────────────┼────────────────┐
            │                │                │
    ┌───────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐
    │   Frontend   │ │    Query    │ │  Ingestion  │
    │   (Nginx)    │ │   Service   │ │   Service   │
    │   Port 80    │ │  Port 8005  │ │  Port 8001  │
    └──────────────┘ └──────────────┘ └──────────────┘
         ECS              ECS              ECS
       Fargate          Fargate          Fargate

    ┌──────────────────────────────────────────────────┐
    │         External Services (not in AWS)           │
    ├──────────────────────────────────────────────────┤
    │  • Pinecone (Vector Database) - gpaas-index      │
    │  • OpenAI (LLM & Embeddings)                     │
    └──────────────────────────────────────────────────┘
```

---

## Next Steps After Deployment

1. **Ingest Data:**
   - Use the Datasets page to upload documents
   - Documents are processed and stored in Pinecone

2. **Test Workflows:**
   - Go to Use Cases page
   - Select a dataset (e.g., NVDA, MSFT)
   - Run Financial Analysis or Risk Assessment

3. **Monitor Performance:**
   - Check CloudWatch metrics
   - Review query latency and costs
   - Monitor ECS task health

4. **Configure Domain:**
   - (Optional) Add custom domain with Route53
   - (Optional) Add SSL certificate with ACM
   - Update ALB listeners for HTTPS

---

## Support & Resources

- **CloudFormation Template:** `infra/aws-infrastructure.yaml`
- **Deployment Script:** `deploy.sh`
- **Dockerfiles:** `Dockerfile.query`, `Dockerfile.ingestion`, `Dockerfile.frontend`
- **AWS ECS Documentation:** https://docs.aws.amazon.com/ecs/
- **CloudFormation Documentation:** https://docs.aws.amazon.com/cloudformation/

For issues, check CloudWatch logs first, then ECS service events, then CloudFormation stack events.
