package fr.exercisebrand.infra;

import static java.util.function.Predicate.not;

import java.nio.file.Path;
import java.util.Optional;

import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;

/**
 * The app stack of Exercise Brand, deployed by GitHub Actions. The role GitHub Actions deploys with is not part of it:
 * ci-role.yaml, deployed once with the AWS CLI by infra/scripts/bootstrap-ci.sh. The app is left out until the API
 * and the front are built and the owner's address is given.
 */
public final class ExerciseBrandInfraApp {

    private ExerciseBrandInfraApp() {
    }

    public static void main(String[] args) {
        App app = new App();
        StackProps paris = StackProps.builder().env(AwsTarget.paris()).build();
        Sources.Check sources = Sources.fromWorkspace(Path.of("..").toAbsolutePath().normalize(),
                Optional.ofNullable(System.getenv("OWNER_EMAIL")).filter(not(String::isBlank)));
        sources.ready().ifPresentOrElse(
                ready -> new ExerciseBrandStack(app, "HevyExerciseBrand", paris, ready),
                () -> System.err.println("HevyExerciseBrand left out: " + String.join("; ", sources.missing())));
        app.synth();
    }

}
