// Jenkins runs directly on the same VPS this site is deployed to, so the
// whole pipeline stays local: build the image here, run it here — no
// registry, no SSH, no Jenkins credentials needed at all.
//
// The only requirement on this host: the user Jenkins runs as must be able
// to run `docker` / `docker compose` (e.g. be in the `docker` group).
// Also requires the "GitHub" plugin and a webhook on the repo pointing at
// http://<jenkins-host>/github-webhook/ so pushes trigger this pipeline.

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '15'))
    }

    triggers {
        githubPush()
    }

    environment {
        IMAGE_NAME  = 'portfolio-v3'
        API_IMAGE   = 'portfolio-v3-api'
        DEPLOY_PATH = '/var/lib/jenkins/portfolio' // where docker-compose.yml/.env live — inside
                                                    // Jenkins' own home, so it's always writable
        HOST_PORT   = '80'                         // port nginx is published on
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Set build metadata') {
            steps {
                script {
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_COMMIT.take(7)}"
                }
            }
        }

        stage('Build images') {
            steps {
                sh 'docker build -t "$IMAGE_NAME:$IMAGE_TAG" -t "$IMAGE_NAME:latest" .'
                sh 'docker build -f server/Dockerfile -t "$API_IMAGE:$IMAGE_TAG" -t "$API_IMAGE:latest" .'
            }
        }

        stage('Deploy') {
            steps {
                sh '''
                    set -e
                    mkdir -p "$DEPLOY_PATH"

                    # Secrets de l'admin : créés une seule fois à la main sur le VPS
                    # (voir README, « Espace admin »). Jenkins ne les lit ni ne les écrase.
                    if [ ! -f "$DEPLOY_PATH/admin.env" ]; then
                        echo "ERREUR : $DEPLOY_PATH/admin.env est introuvable."
                        echo "Créez-le avec ADMIN_PASSWORD_HASH et SESSION_SECRET (npm run hash-password)."
                        exit 1
                    fi

                    cp docker-compose.yml "$DEPLOY_PATH/docker-compose.yml"
                    printf 'IMAGE_TAG=%s\\nHOST_PORT=%s\\n' "$IMAGE_TAG" "$HOST_PORT" > "$DEPLOY_PATH/.env"

                    cd "$DEPLOY_PATH"
                    docker compose -p portfolio up -d
                    docker image prune -f
                '''
            }
        }

        stage('Smoke test') {
            steps {
                sh '''
                    sleep 5
                    curl -fsS "http://localhost:$HOST_PORT" > /dev/null
                    curl -fsS "http://localhost:$HOST_PORT/api/health" > /dev/null
                    curl -fsS "http://localhost:$HOST_PORT/api/content" > /dev/null
                '''
            }
        }
    }

    post {
        failure {
            echo 'Deployment failed — see the failing stage log above.'
        }
    }
}
