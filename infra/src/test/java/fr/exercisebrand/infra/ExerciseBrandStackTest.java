package fr.exercisebrand.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

public class ExerciseBrandStackTest {

    @TempDir
    static Path workspace;

    private static Template template;

    @BeforeAll
    static void synthesize() throws IOException {
        Path lambda = Files.createDirectories(workspace.resolve(Sources.LAMBDA));
        Files.writeString(lambda.resolve("bootstrap"), "binary");
        Path site = Files.createDirectories(workspace.resolve(Sources.SITE));
        Files.writeString(site.resolve("index.html"), "<html></html>");
        Sources sources = new Sources(lambda, site, "owner@example.com");
        template = Template.fromStack(new ExerciseBrandStack(new App(), "HevyExerciseBrand",
                StackProps.builder().env(AwsTarget.paris()).build(), sources));
    }

    @Nested
    public class Costs {

        @Test
        public void payNothingWhileNobodyUsesTheApp() {
            template.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
                    "TableName", "hevy-exercise-brand",
                    "BillingMode", "PAY_PER_REQUEST",
                    "KeySchema", List.of(
                            Map.of("AttributeName", "pk", "KeyType", "HASH"),
                            Map.of("AttributeName", "sk", "KeyType", "RANGE"))));
            template.resourceCountIs("AWS::SecretsManager::Secret", 0);
            template.resourceCountIs("AWS::EC2::NatGateway", 0);
            template.resourceCountIs("AWS::ECS::Service", 0);
        }

        @Test
        public void keepLogsOneWeekAndAlertTheOwnerThroughABudgetOnTheAppTag() {
            template.hasResourceProperties("AWS::Logs::LogGroup", Map.of(
                    "LogGroupName", "/aws/lambda/hevy-exercise-brand-api", "RetentionInDays", 7));
            template.hasResourceProperties("AWS::Budgets::Budget", Map.of("Budget", Match.objectLike(Map.of(
                    "BudgetLimit", Map.of("Amount", 5, "Unit", "USD"),
                    "CostFilters", Map.of("TagKeyValue", List.of("user:app$hevy-exercise-brand"))))));
        }

    }

    @Nested
    public class Api {

        @Test
        public void runsTheRustBinaryOnArmAndReadsItsSettingsFromSsm() {
            template.hasResourceProperties("AWS::Lambda::Function", Match.objectLike(Map.of(
                    "FunctionName", "hevy-exercise-brand-api",
                    "Runtime", "provided.al2023",
                    "Architectures", List.of("arm64"),
                    "Handler", "bootstrap",
                    "Environment", Map.of("Variables", Match.objectLike(Map.of(
                            "PARAMETERS_PREFIX", "/hevy-exercise-brand"))))));
            template.hasResourceProperties("AWS::IAM::Policy", Map.of("PolicyDocument", Map.of("Statement",
                    Match.arrayWith(List.of(Match.objectLike(Map.of(
                            "Effect", "Allow",
                            "Action", "ssm:GetParameters")))))));
            assertThat(template.toJSON().toString()).contains(":parameter/hevy-exercise-brand/*");
        }

        @Test
        public void isReachedThroughAFunctionUrlThatChecksTheCloudFrontHeaderItself() {
            template.hasResourceProperties("AWS::Lambda::Url", Map.of("AuthType", "NONE"));
        }

    }

    @Nested
    public class Site {

        @Test
        public void passesTheApiPathsOnUncachedWithTheSecretHeader() {
            Map<String, Map<String, Object>> distributions = template.findResources("AWS::CloudFront::Distribution");
            assertThat(distributions).hasSize(1);
            String config = distributions.values().iterator().next().toString();
            assertThat(config).contains("PathPattern=/api/*", "PathPattern=/auth/*").doesNotContain("PathPattern=/webhooks/*");
            assertThat(config).contains("HeaderName=x-origin-verify");
            template.hasResourceProperties("AWS::CloudFront::Distribution", Map.of("DistributionConfig",
                    Match.objectLike(Map.of("CacheBehaviors", Match.arrayWith(List.of(Match.objectLike(Map.of(
                            "PathPattern", "/api/*",
                            "CachePolicyId", "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
                            "ViewerProtocolPolicy", "https-only"))))))));
        }

        @Test
        public void servesTheFrontFromAPrivateBucketAndPublishesItsAddressForTheApi() {
            template.hasResourceProperties("AWS::S3::Bucket", Match.objectLike(Map.of(
                    "PublicAccessBlockConfiguration", Map.of(
                            "BlockPublicAcls", true, "BlockPublicPolicy", true,
                            "IgnorePublicAcls", true, "RestrictPublicBuckets", true))));
            template.hasResourceProperties("AWS::SSM::Parameter", Match.objectLike(Map.of(
                    "Name", "/hevy-exercise-brand/public-url", "Type", "String")));
        }

    }

}
