# GPaaS AWS CloudFormation Deployment Guide

Simple deployment of the GPaaS platform to AWS using CloudFormation.

## Prerequisites

1. **AWS CLI** installed and configured
2. **API Keys**:
   - Pinecone API Key from [Pinecone Console](https://app.pinecone.io)
   - OpenAI API Key from [OpenAI Platform](https://platform.openai.com)

## Quick Deployment (3 Steps)

### Step 1: Configure Parameters

Create your parameters file from the template:

```bash
cp infra/parameters.template.json infra/parameters.json
```

Edit `infra/parameters.json` with your API keys:

```json
[
  {
    "ParameterKey": "PineconeApiKey",
    "ParameterValue": "your-actual-pinecone-api-key"
  },
  {
    "ParameterKey": "OpenAIApiKey",
    "ParameterValue": "your-actual-openai-api-key"
  },
  {
    "ParameterKey": "PineconeIndex",
    "ParameterValue": "gpaas-vectors"
  },
  {
    "ParameterKey": "Environment",
    "ParameterValue": "development"
  }
]
```

### Step 2: Run Deployment Script

```bash
bash deploy.sh

# The script will deploy the CloudFormation stack with your parameters
```

### Step 3: Get Your Application URL

After deployment completes (~10-15 minutes), the script will display your application URL.

Or retrieve it manually:

```bash
aws cloudformation describe-stacks \
  --stack-name gpaas-platform \
  --query 'Stacks[0].Outputs[?OutputKey==`LoadBalancerURL`].OutputValue' \
  --output text
```

```

## What Gets Deployed

The CloudFormation stack creates:
- VPC with public/private subnets across 2 availability zones
- Application Load Balancer
- ECS Fargate cluster with auto-scaling
- CloudWatch logging and monitoring

**Estimated Monthly Cost**: ~$110-215 (Development environment)

## Update Stack

To update the stack with new parameters:

```bash
bash deploy.sh
```

The script will detect the existing stack and update it.

## Delete Stack

To remove all AWS resources:

```bash
aws cloudformation delete-stack --stack-name gpaas-platform --region us-east-1
```

## Troubleshooting

### View Logs

```bash
# Check CloudFormation events
aws cloudformation describe-stack-events \
  --stack-name gpaas-platform \
  --max-items 10

# View ECS service logs
aws logs tail /ecs/gpaas-query-service --follow
```

### Common Issues

**Stack fails to create**: Check CloudFormation events for specific error messages
**Missing parameters**: Ensure `infra/parameters.json` has all required values
**Permission errors**: Verify your AWS credentials have necessary permissions

---

For detailed architecture and advanced configuration, see the CloudFormation template: `infra/aws-infrastructure.yaml`
