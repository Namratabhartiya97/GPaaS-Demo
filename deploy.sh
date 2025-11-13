#!/bin/bash

# GPaaS Complete Deployment Script
# Builds Docker images, pushes to ECR, and deploys infrastructure

set -e

# Configuration
AWS_REGION=${AWS_REGION:-us-east-1}
STACK_NAME=${STACK_NAME:-gpaas-platform}
TEMPLATE_FILE="infra/aws-infrastructure.yaml"
PARAMETERS_FILE="infra/parameters.json"
IMAGE_TAG="$(date +%Y%m%d-%H%M%S)"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}=== GPaaS Complete Deployment ===${NC}\n"

# Check AWS CLI
if ! command -v aws &> /dev/null; then
    echo -e "${RED}[ERROR]${NC} AWS CLI is not installed"
    exit 1
fi

# Check Docker
if ! command -v docker &> /dev/null; then
    echo -e "${RED}[ERROR]${NC} Docker is not installed"
    exit 1
fi

# Check parameters file
if [ ! -f "$PARAMETERS_FILE" ]; then
    echo -e "${RED}[ERROR]${NC} Parameters file not found: $PARAMETERS_FILE"
    echo "Please create it from the template:"
    echo "  cp infra/parameters.template.json infra/parameters.json"
    echo "  # Then edit with your API keys"
    exit 1
fi

# Get AWS Account ID
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo -e "${GREEN}[INFO]${NC} AWS Account: $AWS_ACCOUNT_ID"
echo -e "${GREEN}[INFO]${NC} AWS Region: $AWS_REGION"
echo ""

# Step 1: Create ECR Repositories
echo -e "${GREEN}[STEP 1/4]${NC} Creating ECR repositories..."
for repo in gpaas-query-service gpaas-ingestion-service gpaas-frontend; do
    if aws ecr describe-repositories --repository-names $repo --region $AWS_REGION &> /dev/null; then
        echo -e "${YELLOW}[INFO]${NC} Repository $repo already exists"
    else
        aws ecr create-repository --repository-name $repo --region $AWS_REGION > /dev/null
        echo -e "${GREEN}[INFO]${NC} Created repository $repo"
    fi
done
echo ""

# Step 2: Build and Push Docker Images
echo -e "${GREEN}[STEP 2/4]${NC} Building and pushing Docker images..."

# Login to ECR
echo -e "${GREEN}[INFO]${NC} Logging into ECR..."
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

# Build and push Query Service
echo -e "${GREEN}[INFO]${NC} Building Query Service..."
docker build -f Dockerfile.query -t gpaas-query-service .
docker tag gpaas-query-service:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-query-service:latest
docker tag gpaas-query-service:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-query-service:$IMAGE_TAG
echo -e "${GREEN}[INFO]${NC} Pushing Query Service (tags: latest, $IMAGE_TAG)..."
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-query-service:latest
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-query-service:$IMAGE_TAG

# Build and push Ingestion Service
echo -e "${GREEN}[INFO]${NC} Building Ingestion Service..."
docker build -f Dockerfile.ingestion -t gpaas-ingestion-service .
docker tag gpaas-ingestion-service:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-ingestion-service:latest
docker tag gpaas-ingestion-service:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-ingestion-service:$IMAGE_TAG
echo -e "${GREEN}[INFO]${NC} Pushing Ingestion Service (tags: latest, $IMAGE_TAG)..."
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-ingestion-service:latest
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-ingestion-service:$IMAGE_TAG

# Build and push Frontend
echo -e "${GREEN}[INFO]${NC} Building Frontend..."
docker build -f Dockerfile.frontend -t gpaas-frontend .
docker tag gpaas-frontend:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-frontend:latest
docker tag gpaas-frontend:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-frontend:$IMAGE_TAG
echo -e "${GREEN}[INFO]${NC} Pushing Frontend (tags: latest, $IMAGE_TAG)..."
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-frontend:latest
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/gpaas-frontend:$IMAGE_TAG

echo -e "${GREEN}[SUCCESS]${NC} All images built and pushed!"
echo ""

# Step 3: Deploy CloudFormation Stack
echo -e "${GREEN}[STEP 3/4]${NC} Deploying CloudFormation stack..."

# Check if stack exists
if aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" &> /dev/null; then
    echo -e "${YELLOW}[INFO]${NC} Stack exists. Updating..."
    
    UPDATE_OUTPUT=$(aws cloudformation update-stack \
        --stack-name "$STACK_NAME" \
        --template-body file://"$TEMPLATE_FILE" \
        --parameters file://"$PARAMETERS_FILE" \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION" 2>&1)
    
    UPDATE_EXIT_CODE=$?
    
    if [ $UPDATE_EXIT_CODE -eq 0 ]; then
        echo -e "${GREEN}[INFO]${NC} Waiting for stack update (this may take a few minutes)..."
        aws cloudformation wait stack-update-complete \
            --stack-name "$STACK_NAME" \
            --region "$AWS_REGION"
        
        echo -e "${GREEN}[SUCCESS]${NC} Stack updated successfully!"
    elif echo "$UPDATE_OUTPUT" | grep -q "No updates are to be performed"; then
        echo -e "${YELLOW}[INFO]${NC} No CloudFormation changes detected. Skipping stack update."
        echo -e "${GREEN}[INFO]${NC} Will proceed to update ECS services with new images..."
    else
        echo -e "${RED}[ERROR]${NC} Stack update failed:"
        echo "$UPDATE_OUTPUT"
        exit 1
    fi
else
    echo -e "${GREEN}[INFO]${NC} Creating new stack..."
    
    aws cloudformation create-stack \
        --stack-name "$STACK_NAME" \
        --template-body file://"$TEMPLATE_FILE" \
        --parameters file://"$PARAMETERS_FILE" \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION"
    
    echo -e "${GREEN}[INFO]${NC} Waiting for stack creation (this takes 10-15 minutes)..."
    aws cloudformation wait stack-create-complete \
        --stack-name "$STACK_NAME" \
        --region "$AWS_REGION"
    
    echo -e "${GREEN}[SUCCESS]${NC} Stack created successfully!"
fi
echo ""

# Step 4: Force ECS Service Update to Use New Images
echo -e "${GREEN}[STEP 4/4]${NC} Updating ECS services with new images..."

CLUSTER_NAME=$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --query 'Stacks[0].Outputs[?OutputKey==`ECSClusterName`].OutputValue' \
    --output text)

if [ -n "$CLUSTER_NAME" ]; then
    echo -e "${GREEN}[INFO]${NC} ECS Cluster: $CLUSTER_NAME"
    
    # Check if services exist before trying to update
    QUERY_SERVICE="${STACK_NAME}-query-service"
    INGESTION_SERVICE="${STACK_NAME}-ingestion-service"
    FRONTEND_SERVICE="${STACK_NAME}-frontend"
    
    if aws ecs describe-services --cluster "$CLUSTER_NAME" --services "$QUERY_SERVICE" --region "$AWS_REGION" &> /dev/null; then
        echo -e "${GREEN}[INFO]${NC} Forcing service update for Query Service..."
        aws ecs update-service \
            --cluster "$CLUSTER_NAME" \
            --service "$QUERY_SERVICE" \
            --force-new-deployment \
            --region "$AWS_REGION" > /dev/null 2>&1
        echo -e "${GREEN}[SUCCESS]${NC} Query Service update initiated"
    else
        echo -e "${YELLOW}[INFO]${NC} Query service is starting for the first time..."
    fi
    
    if aws ecs describe-services --cluster "$CLUSTER_NAME" --services "$INGESTION_SERVICE" --region "$AWS_REGION" &> /dev/null; then
        echo -e "${GREEN}[INFO]${NC} Forcing service update for Ingestion Service..."
        aws ecs update-service \
            --cluster "$CLUSTER_NAME" \
            --service "$INGESTION_SERVICE" \
            --force-new-deployment \
            --region "$AWS_REGION" > /dev/null 2>&1
        echo -e "${GREEN}[SUCCESS]${NC} Ingestion Service update initiated"
    else
        echo -e "${YELLOW}[INFO]${NC} Ingestion service is starting for the first time..."
    fi
    
    if aws ecs describe-services --cluster "$CLUSTER_NAME" --services "$FRONTEND_SERVICE" --region "$AWS_REGION" &> /dev/null; then
        echo -e "${GREEN}[INFO]${NC} Forcing service update for Frontend Service..."
        aws ecs update-service \
            --cluster "$CLUSTER_NAME" \
            --service "$FRONTEND_SERVICE" \
            --force-new-deployment \
            --region "$AWS_REGION" > /dev/null 2>&1
        echo -e "${GREEN}[SUCCESS]${NC} Frontend Service update initiated"
    else
        echo -e "${YELLOW}[INFO]${NC} Frontend service is starting for the first time..."
    fi
    
    echo ""
    echo -e "${GREEN}[INFO]${NC} ECS services are deploying with new images (tag: $IMAGE_TAG)"
    echo -e "${YELLOW}[NOTE]${NC} Services will take 2-3 minutes to fully update..."
else
    echo -e "${YELLOW}[INFO]${NC} Stack is being created for the first time. Services will start automatically."
fi
echo ""

# Get outputs
echo ""
echo -e "${GREEN}=== Deployment Complete ===${NC}"
echo ""

LOAD_BALANCER_URL=$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --query 'Stacks[0].Outputs[?OutputKey==`LoadBalancerURL`].OutputValue' \
    --output text)

echo -e "${GREEN}Application URL:${NC} $LOAD_BALANCER_URL"
echo ""
echo "Your GPaaS platform is now running on AWS!"
echo "Note: ECS services may take 2-3 minutes to fully start."
