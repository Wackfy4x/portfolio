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

        stage('API tests') {
            // Tests de l'API contre une vraie base PostgreSQL jetable
            steps {
                sh '''
                    set -e
                    NET="pf-test-$BUILD_NUMBER"
                    DB="pf-test-db-$BUILD_NUMBER"
                    cleanup() { docker rm -f "$DB" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; }
                    trap cleanup EXIT
                    docker network create "$NET" >/dev/null
                    docker run -d --name "$DB" --network "$NET" \
                        -e POSTGRES_PASSWORD=test -e POSTGRES_DB=portfolio_test postgres:16-alpine >/dev/null
                    for i in $(seq 1 30); do docker exec "$DB" pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
                    docker run --rm --network "$NET" -v "$PWD":/repo -w /repo/server \
                        -e TEST_DATABASE_URL="postgres://postgres:test@$DB:5432/portfolio_test" \
                        node:20-alpine sh -c "npm ci --no-audit --no-fund && npm test"
                '''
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
                        echo "Créez-le avec POSTGRES_PASSWORD, JWT_SECRET, ADMIN_EMAIL et ADMIN_PASSWORD (voir README)."
                        exit 1
                    fi
                    for key in POSTGRES_PASSWORD JWT_SECRET; do
                        grep -q "^$key=." "$DEPLOY_PATH/admin.env" || { echo "ERREUR : $key manquant dans admin.env"; exit 1; }
                    done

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
                    # L'API attend la base puis applique les migrations
                    for i in $(seq 1 30); do
                        curl -fsS "http://localhost:$HOST_PORT/api/health" > /dev/null && break
                        sleep 2
                    done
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
