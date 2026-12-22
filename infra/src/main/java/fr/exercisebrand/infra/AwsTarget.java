package fr.exercisebrand.infra;

import software.amazon.awscdk.Environment;

/**
 * Where Exercise Brand runs, written once: in Paris, deployed from the main branch of its repository. The account is the
 * one of the credentials used to deploy, kept out of this public repository: the bootstrap script asks to confirm it,
 * and GitHub Actions can only take the role created in it.
 */
public final class AwsTarget {

    public static final String REGION = "eu-west-3";

    /**
     * The repository as GitHub names it in the subject of its OIDC tokens: owner and repository each followed by
     * their immutable id, so that a renamed or recreated repository is not trusted by mistake.
     */
    public static final String GITHUB_SUBJECT_REPOSITORY = "SigMael@37075165/hevy-exercise-brand@1505940725";

    public static final String DEPLOYED_BRANCH = "main";

    /**
     * The SSM parameters the API reads at start-up live under this path.
     */
    public static final String PARAMETERS_PREFIX = "/hevy-exercise-brand";

    /**
     * Tag on every resource of the app, which the budget filters on.
     */
    public static final String APP_TAG = "hevy-exercise-brand";

    private AwsTarget() {
    }

    public static Environment paris() {
        return Environment.builder().region(REGION).build();
    }

    public static String parameter(String name) {
        return PARAMETERS_PREFIX + "/" + name;
    }

}
